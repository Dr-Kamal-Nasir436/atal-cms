// app/api/appointments/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Appointment } from "@/lib/models/Appointment";
import { LabTest } from "@/lib/models/LabTest";
import { Prescription } from "@/lib/models/Prescription";
import { jwtVerify } from "jose";
import mongoose from "mongoose";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-this";

async function verifyToken(token: string) {
  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch (error) {
    return null;
  }
}

const MANAGE_ROLES = ["admin", "receptionist", "doctor", "pharmacist"];

function isDoctorOwner(appointment: any, userId: string) {
  const doctorId =
    typeof appointment?.doctor === "object"
      ? appointment.doctor?._id?.toString()
      : appointment?.doctor?.toString();
  return doctorId === userId;
}

function canManageAppointment(appointment: any, userId: string, role: string) {
  if (!role || !MANAGE_ROLES.includes(role)) return false;
  if (role === "doctor") return isDoctorOwner(appointment, userId);
  return true;
}

function normalizeStatus(status: string) {
  const map: Record<string, string> = {
    waiting: "checked-in",
    "in-consultation": "in-progress",
    in_consultation: "in-progress",
    "in consultation": "in-progress",
    noshow: "no-show",
    "no show": "no-show",
  };
  return map[status.toLowerCase()] || status;
}

const VALID_STATUSES = [
  "scheduled",
  "confirmed",
  "checked-in",
  "in-progress",
  "completed",
  "cancelled",
  "no-show",
  "rescheduled",
];

// PATCH: update appointment details, cancel, reschedule or change status
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await dbConnect();

    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. No token provided." },
        { status: 401 },
      );
    }

    const payload = await verifyToken(authHeader.split(" ")[1]);
    if (!payload) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired token." },
        { status: 401 },
      );
    }

    const userId = payload.id as string;
    const userRole = payload.role as string;
    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, error: "Invalid appointment id" },
        { status: 400 },
      );
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return NextResponse.json(
        { success: false, error: "Appointment not found" },
        { status: 404 },
      );
    }

    if (!canManageAppointment(appointment, userId, userRole)) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden. You don't have permission to update this appointment.",
        },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const action = body.action as string | undefined;

    if (action === "cancel" || request.method === "DELETE") {
      if (appointment.status === "completed") {
        return NextResponse.json(
          { success: false, error: "Completed appointments cannot be cancelled" },
          { status: 400 },
        );
      }
      appointment.status = "cancelled";
      appointment.cancelledReason =
        typeof body.reason === "string" ? body.reason.trim() : "";
      appointment.cancelledAt = new Date();
      appointment.cancelledBy = new mongoose.Types.ObjectId(userId);
      appointment.updatedBy = new mongoose.Types.ObjectId(userId);
      await appointment.save();

      return NextResponse.json({
        success: true,
        data: appointment,
        message: "Appointment cancelled successfully",
      });
    }

    if (action === "reschedule") {
      const newStartTime = body.newStartTime ? new Date(body.newStartTime) : null;
      if (!newStartTime || isNaN(newStartTime.getTime())) {
        return NextResponse.json(
          { success: false, error: "A valid newStartTime is required" },
          { status: 400 },
        );
      }

      if (newStartTime < new Date()) {
        return NextResponse.json(
          { success: false, error: "Appointment time cannot be in the past" },
          { status: 400 },
        );
      }

      const duration = Number(body.duration) > 0
        ? Math.min(Math.max(Number(body.duration), 5), 480)
        : appointment.duration;

      const newEndTime = new Date(newStartTime.getTime() + duration * 60000);
      const doctorId = appointment.doctor.toString();

      const isAvailable = await Appointment.checkAvailability(
        doctorId,
        newStartTime,
        duration,
        id,
      );

      if (!isAvailable) {
        return NextResponse.json(
          { success: false, error: "Doctor is not available at this time" },
          { status: 409 },
        );
      }

      appointment.startTime = newStartTime;
      appointment.endTime = newEndTime;
      appointment.duration = duration;
      const day = new Date(newStartTime);
      day.setHours(0, 0, 0, 0);
      appointment.date = day;
      appointment.status = "scheduled";
      appointment.rescheduledFrom =
        appointment.rescheduledFrom || appointment._id;
      appointment.cancelledReason = undefined;
      appointment.cancelledAt = undefined;
      appointment.cancelledBy = undefined;
      appointment.updatedBy = new mongoose.Types.ObjectId(userId);
      await appointment.save();

      return NextResponse.json({
        success: true,
        data: appointment,
        message: "Appointment rescheduled successfully",
      });
    }

    if (action === "status" || body.status) {
      const status = normalizeStatus(String(action === "status" ? body.status : body.status));
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json(
          { success: false, error: `Invalid appointment status: ${status}` },
          { status: 400 },
        );
      }

      if (status === "cancelled") {
        appointment.cancelledReason =
          typeof body.reason === "string" ? body.reason.trim() : undefined;
        appointment.cancelledAt = new Date();
        appointment.cancelledBy = new mongoose.Types.ObjectId(userId);
      }

      if (status === "checked-in" && !appointment.checkInTime) {
        appointment.checkInTime = new Date();
      }
      if (status === "completed" && !appointment.checkOutTime) {
        appointment.checkOutTime = new Date();
      }

      appointment.status = status as typeof appointment.status;
      appointment.updatedBy = new mongoose.Types.ObjectId(userId);
      await appointment.save();

      return NextResponse.json({
        success: true,
        data: appointment,
        message: "Appointment status updated successfully",
      });
    }

    // Generic edit of editable appointment fields
    const editableFields = [
      "appointmentType",
      "reason",
      "symptoms",
      "priority",
      "notes",
      "consultationFee",
      "duration",
    ] as const;

    let changed = false;
    for (const field of editableFields) {
      if (body[field] !== undefined) {
        (appointment as any)[field] = body[field];
        changed = true;
      }
    }

    if (body.startTime) {
      const start = new Date(body.startTime);
      if (isNaN(start.getTime())) {
        return NextResponse.json(
          { success: false, error: "Invalid startTime" },
          { status: 400 },
        );
      }
      if (start < new Date()) {
        return NextResponse.json(
          { success: false, error: "Appointment time cannot be in the past" },
          { status: 400 },
        );
      }
      const duration = Number(body.duration) || appointment.duration;
      const available = await Appointment.checkAvailability(
        appointment.doctor.toString(),
        start,
        duration,
        id,
      );
      if (!available) {
        return NextResponse.json(
          { success: false, error: "Doctor is not available at this time" },
          { status: 409 },
        );
      }
      appointment.startTime = start;
      appointment.endTime = new Date(start.getTime() + duration * 60000);
      appointment.duration = duration;
      const day = new Date(start);
      day.setHours(0, 0, 0, 0);
      appointment.date = day;
      changed = true;
    }

    if (!changed) {
      return NextResponse.json(
        { success: false, error: "No supported fields were provided" },
        { status: 400 },
      );
    }

    appointment.updatedBy = new mongoose.Types.ObjectId(userId);
    await appointment.save();

    return NextResponse.json({
      success: true,
      data: appointment,
      message: "Appointment updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating appointment:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update appointment" },
      { status: 500 },
    );
  }
}

// DELETE: cancel an appointment without deleting its history
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return PATCH(request, context);
}

// GET: Get single appointment details with ALL related data
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await dbConnect();

    // Authentication
    const authHeader = request.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. No token provided." },
        { status: 401 },
      );
    }

    const token = authHeader.split(" ")[1];
    const payload = await verifyToken(token);

    if (!payload) {
      return NextResponse.json(
        { success: false, error: "Invalid or expired token." },
        { status: 401 },
      );
    }

    const userId = payload.id as string;
    const userRole = payload.role as string;

    // UNWRAP THE PARAMS PROMISE
    const { id: appointmentId } = await params;

    console.log(
      `Fetching appointment ${appointmentId} for user ${userId} (${userRole})`,
    );

    // Get appointment with basic info
    const appointment = await Appointment.findById(appointmentId)
      .populate(
        "patient",
        "name phone email patientId dateOfBirth gender address bloodGroup",
      )
      .populate(
        "doctor",
        "name specialization department licenseNumber phone email",
      )
      .populate("createdBy", "name role")
      .lean();

    if (!appointment) {
      return NextResponse.json(
        { success: false, error: "Appointment not found" },
        { status: 404 },
      );
    }

    // Check permissions
    const isDoctorOwner =
      userRole === "doctor" && appointment.doctor?._id?.toString() === userId;
    const isReceptionistOrAdmin = ["receptionist", "admin"].includes(userRole);
    const isPharmacist = userRole === "pharmacist";

    if (!isDoctorOwner && !isReceptionistOrAdmin && !isPharmacist) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Forbidden. You don't have permission to view this appointment.",
        },
        { status: 403 },
      );
    }

    // IMPORTANT: Fetch ALL lab tests for this appointment
    const labTests = await LabTest.find({
      appointment: new mongoose.Types.ObjectId(appointmentId),
    })
      .populate("patient", "name patientId")
      .populate("doctor", "name")
      .populate("orderedBy", "name")
      .select(
        "testId testName category price discountedPrice status priority specimen charges orderedAt collectedAt completedAt reportedAt notes",
      )
      .sort({ orderedAt: -1 })
      .lean();

    console.log(
      `Found ${labTests.length} lab tests for appointment ${appointmentId}`,
    );

    // Fetch ALL prescriptions for this appointment
    const prescriptions = await Prescription.find({
      appointment: new mongoose.Types.ObjectId(appointmentId),
    })
      .populate("patient", "name patientId")
      .populate("doctor", "name specialization")
      .select(
        "prescriptionId prescribedDate diagnosis medications instructions notes status expiryDate",
      )
      .sort({ prescribedDate: -1 })
      .lean();

    console.log(
      `Found ${prescriptions.length} prescriptions for appointment ${appointmentId}`,
    );

    // Calculate totals for billing
    const labTestsTotal = labTests.reduce((sum, test) => {
      const basePrice = test.discountedPrice || test.price || 0;
      const tax = test.charges?.tax || 0;
      const otherCharges = test.charges?.otherCharges || 0;
      const discount = test.charges?.discount || 0;
      return sum + basePrice + tax + otherCharges - discount;
    }, 0);

    const prescriptionsTotal = prescriptions.reduce((sum, prescription) => {
      if (prescription.medications && Array.isArray(prescription.medications)) {
        return (
          sum +
          prescription.medications.reduce(
            (medSum: number, med: any) =>
              medSum + (med.quantity || 1) * (med.price || 0),
            0,
          )
        );
      }
      return sum;
    }, 0);

    const consultationFee =
      (appointment as any).consultationFee ??
      (appointment as any).doctorFee ??
      (appointment.appointmentType === "emergency"
        ? 150
        : appointment.appointmentType === "procedure"
          ? 200
          : 100);

    const totalAmount = labTestsTotal + prescriptionsTotal + consultationFee;

    // Calculate payment summary
    const paidAmount = labTests.reduce(
      (sum, test) => sum + (test.charges?.paid || 0),
      0,
    );

    const dueAmount = labTests.reduce(
      (sum, test) => sum + (test.charges?.due || 0),
      0,
    );

    return NextResponse.json({
      success: true,
      data: {
        ...appointment,
        labTests, // Make sure this is included
        prescriptions, // Make sure this is included
        billingSummary: {
          consultationFee,
          labTestsTotal,
          prescriptionsTotal,
          totalAmount,
          paidAmount,
          dueAmount,
          paymentStatus:
            dueAmount === 0
              ? "fully_paid"
              : paidAmount > 0
                ? "partially_paid"
                : "pending",
        },
      },
    });
  } catch (error: any) {
    console.error("Error fetching appointment:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch appointment" },
      { status: 500 },
    );
  }
}
