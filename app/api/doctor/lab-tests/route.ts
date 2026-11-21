// app/api/doctor/lab-tests/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabTest } from "@/lib/models/LabTest";
import { Patient } from "@/lib/models/Patient";
import { Appointment } from "@/lib/models/Appointment";
import { authenticateRequest, canAccessLaboratory } from "@/lib/auth";
import mongoose from "mongoose";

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

    // Only doctors and lab staff can view lab tests
    const allowedRoles = ["doctor", "lab_technician", "admin", "nurse"];
    if (!auth.userRole || !allowedRoles.includes(auth.userRole)) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Insufficient permissions." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const dateFrom = searchParams.get("dateFrom");
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const skip = (page - 1) * limit;

    const query: any = {};

    // Role-based filtering: doctors only see their own tests
    if (auth.userRole === "doctor") {
      query.doctor = new mongoose.Types.ObjectId(auth.userId);
    }

    if (dateFrom) {
      query.orderedAt = { $gte: new Date(dateFrom) };
    }

    if (status) {
      query.status = status;
    }

    if (search) {
      const searchRegex = new RegExp(search, "i");
      query.$or = [
        { testName: searchRegex },
        { testId: searchRegex },
      ];
    }

    const [tests, total] = await Promise.all([
      LabTest.find(query)
        .populate("patient", "name patientId phone age gender")
        .populate("doctor", "name specialization")
        .sort({ orderedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      LabTest.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      data: tests,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("Error fetching doctor lab tests:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch lab tests" },
      { status: 500 },
    );
  }
}

export async function POST(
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

    // Only doctors can order lab tests
    if (auth.userRole !== "doctor" && auth.userRole !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Only doctors can order lab tests." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const {
      appointmentId,
      testName,
      category = "blood_test",
      description = "",
      price,
      priority = "routine",
      notes = "",
      specimenType = "blood",
      patientId,
    } = body;

    if (!testName || !price) {
      return NextResponse.json(
        { success: false, error: "Test name and price are required" },
        { status: 400 },
      );
    }

    // Resolve patient from appointment if provided
    let resolvedPatientId = patientId;
    if (appointmentId && !resolvedPatientId) {
      const appointment = await Appointment.findById(appointmentId);
      if (appointment) {
        resolvedPatientId = appointment.patient;
      }
    }

    if (!resolvedPatientId) {
      return NextResponse.json(
        { success: false, error: "Patient is required" },
        { status: 400 },
      );
    }

    const patient = await Patient.findById(resolvedPatientId);
    if (!patient) {
      return NextResponse.json(
        { success: false, error: "Patient not found" },
        { status: 404 },
      );
    }

    const labTest = await LabTest.create({
      testName,
      category,
      description,
      price: Number(price),
      priority,
      patient: new mongoose.Types.ObjectId(resolvedPatientId),
      doctor: new mongoose.Types.ObjectId(auth.userId),
      orderedBy: new mongoose.Types.ObjectId(auth.userId),
      orderedAt: new Date(),
      status: "ordered",
      collectionStatus: "pending",
      processingStatus: "pending",
      verificationStatus: "pending",
      paymentVerified: false,
      notes,
      specimen: {
        type: specimenType,
      },
      charges: {
        basePrice: Number(price),
        tax: 0,
        discount: 0,
        otherCharges: 0,
        totalAmount: Number(price),
        paid: 0,
        due: Number(price),
        paymentStatus: "pending",
      },
      ...(appointmentId && { appointment: new mongoose.Types.ObjectId(appointmentId) }),
    });

    const populatedTest = await LabTest.findById(labTest._id)
      .populate("patient", "name patientId phone age gender")
      .populate("doctor", "name specialization")
      .lean();

    return NextResponse.json({
      success: true,
      data: populatedTest,
      message: "Lab test ordered successfully",
    }, { status: 201 });
  } catch (error: any) {
    console.error("Error ordering lab test:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to order lab test" },
      { status: 500 },
    );
  }
}
