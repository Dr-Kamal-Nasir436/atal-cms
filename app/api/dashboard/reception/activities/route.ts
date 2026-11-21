// app/api/dashboard/reception/activities/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { authenticateRequest } from "@/lib/auth";
import { LabTest } from "@/lib/models/LabTest";
import { Admission } from "@/lib/models/Admission";
import { Appointment } from "@/lib/models/Appointment";
import { Payment } from "@/lib/models/Payment";

export async function GET(
  request: NextRequest,
) {
  try {
    await dbConnect();

    const auth = await authenticateRequest(request);
    if (!auth.success) {
      return NextResponse.json(
        { success: false, error: auth.error },
        { status: auth.status || 401 },
      );
    }

    const allowedRoles = ["receptionist", "admin"];
    if (!auth.userRole || !allowedRoles.includes(auth.userRole)) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Insufficient permissions." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "10"), 50);

    const recentDate = new Date();
    recentDate.setDate(recentDate.getDate() - 7);

    const activities: any[] = [];

    // Recent lab tests
    const recentTests = await LabTest.find({
      createdAt: { $gte: recentDate },
    })
      .sort({ createdAt: -1 })
      .limit(Math.ceil(limit / 4))
      .populate("patient", "name patientId")
      .lean();

    for (const test of recentTests) {
      const patient: any = (test as any).patient;
      activities.push({
        id: `lab-${test._id}`,
        type: "lab_test",
        title: "Lab Test Ordered",
        description: `${patient?.name || "Unknown Patient"}`,
        timestamp: test.createdAt,
        status: test.status,
      });
    }

    // Recent admissions
    const recentAdmissions = await Admission.find({
      admissionDate: { $gte: recentDate },
    })
      .sort({ admissionDate: -1 })
      .limit(Math.ceil(limit / 4))
      .populate("patient", "name patientId")
      .lean();

    for (const admission of recentAdmissions) {
      const patient: any = (admission as any).patient;
      activities.push({
        id: `admission-${admission._id}`,
        type: "admission",
        title: "New Admission",
        description: `${patient?.name || "Unknown Patient"} admitted to ${admission.ward}`,
        timestamp: admission.admissionDate,
        status: admission.status,
      });
    }

    // Recent appointments
    const recentAppointments = await Appointment.find({
      createdAt: { $gte: recentDate },
    })
      .sort({ createdAt: -1 })
      .limit(Math.ceil(limit / 4))
      .populate("patient", "name patientId")
      .lean();

    for (const appt of recentAppointments) {
      const patient: any = (appt as any).patient;
      activities.push({
        id: `appointment-${appt._id}`,
        type: "appointment",
        title: "New Appointment",
        description: `${patient?.name || "Unknown Patient"} - ${appt.reason || "Consultation"}`,
        timestamp: appt.createdAt,
        status: appt.status,
      });
    }

    // Sort all activities by timestamp descending and limit
    activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    const limited = activities.slice(0, limit);

    return NextResponse.json({
      success: true,
      data: limited,
      count: limited.length,
    });
  } catch (error: any) {
    console.error("Error fetching reception activities:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch activities" },
      { status: 500 },
    );
  }
}
