// app/api/laboratory/tests/[id]/results/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabTest } from "@/lib/models/LabTest";
import { authenticateRequest } from "@/lib/auth";
import mongoose from "mongoose";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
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

    // Only lab technicians can add results
    if (auth.userRole !== "lab_technician" && auth.userRole !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error: "Only lab technicians can add test parameters",
        },
        { status: 403 },
      );
    }

    const { id: testId } = await params;
    const body = await request.json();
    const { parameters, interpretation, processingStatus } = body;

    // Find the test
    const test = await LabTest.findById(testId);

    if (!test) {
      return NextResponse.json(
        { success: false, error: "Lab test not found" },
        { status: 404 },
      );
    }

    // Prevent edits after finalization
    if (test.finalized) {
      return NextResponse.json(
        {
          success: false,
          error: "Test has been finalized and results cannot be edited",
        },
        { status: 400 },
      );
    }

    // Check payment verification for routine tests
    if (test.priority === "routine" && !test.paymentVerified) {
      return NextResponse.json(
        {
          success: false,
          error: "Payment must be verified before adding results",
        },
        { status: 400 },
      );
    }

    // Update test with results
    test.results = {
      parameters: parameters.map((p: any) => ({
        name: p.name,
        value: p.value,
        unit: p.unit || "",
        normalRange: p.normalRange || "",
        remarks: p.remarks || "",
        group: p.group || undefined,
        flag: p.flag || "normal",
      })),
      interpretation: interpretation || "",
      reportedBy: new mongoose.Types.ObjectId(auth.userId),
      reportedAt: new Date(),
    };

    // Update status - only update processingStatus, not overall status
    // Status will be set to "completed" when sample is collected
    if (processingStatus) test.processingStatus = processingStatus;

    // Don't set completed time yet - sample collection is the final step

    await test.save();

    // Best-effort: consume configured lab materials at the results stage.
    // Never blocks result saving if inventory is missing or misconfigured.
    if (processingStatus === "completed") {
      try {
        await fetch(
          `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/laboratory/inventory/consume-for-test`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              cookie: request.headers.get("cookie") || "",
            },
            body: JSON.stringify({
              test: testId,
              testName: test.testName,
            }),
          },
        );
      } catch (e) {
        console.warn("Auto-consumption failed (non-blocking):", e);
      }
    }

    // Return updated test
    const updatedTest = await LabTest.findById(testId)
      .populate("patient", "name patientId")
      .populate("doctor", "name")
      .populate("results.reportedBy", "name")
      .lean();

    return NextResponse.json({
      success: true,
      data: updatedTest,
      message: "Test parameters added successfully",
    });
  } catch (error: any) {
    console.error("Error adding test parameters:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to save test parameters",
      },
      { status: 500 },
    );
  }
}
