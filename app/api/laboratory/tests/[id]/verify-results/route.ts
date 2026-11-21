// app/api/laboratory/tests/[id]/verify-results/route.ts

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

    // Only lab technicians and admin can verify/unverify results
    if (
      auth.userRole !== "lab_technician" &&
      auth.userRole !== "admin"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Forbidden. Only lab technicians can verify results.",
        },
        { status: 403 },
      );
    }

    const { id: testId } = await params;
    const body = await request.json();
    const { verify = true, notes } = body;

    const labTest = await LabTest.findById(testId);

    if (!labTest) {
      return NextResponse.json(
        { success: false, error: "Lab test not found" },
        { status: 404 },
      );
    }

    // Check if test has results to verify
    if (
      !labTest.results ||
      !labTest.results.parameters ||
      labTest.results.parameters.length === 0
    ) {
      return NextResponse.json(
        { success: false, error: "No results to verify" },
        { status: 400 },
      );
    }

    // Check if test is cancelled
    if (labTest.status === "cancelled") {
      return NextResponse.json(
        { success: false, error: "Cannot verify results for cancelled test" },
        { status: 400 },
      );
    }

    if (verify) {
      // Already verified
      if (labTest.verificationStatus === "verified") {
        return NextResponse.json(
          { success: false, error: "Results are already verified" },
          { status: 400 },
        );
      }
      // Cannot verify finalized test
      if (labTest.finalized) {
        return NextResponse.json(
          { success: false, error: "Cannot verify results for finalized test" },
          { status: 400 },
        );
      }

      const updateData: any = {
        verificationStatus: "verified",
        "verificationDetails.verifiedBy": new mongoose.Types.ObjectId(
          auth.userId!,
        ),
        "verificationDetails.verifiedAt": new Date(),
      };
      if (notes) {
        updateData["verificationDetails.verificationNotes"] = notes;
      }
      if (!labTest.reportedAt) {
        updateData.reportedAt = new Date();
        updateData.status = "reported";
      }

      await LabTest.findByIdAndUpdate(testId, { $set: updateData });
    } else {
      // Unverify - only if currently verified
      if (labTest.verificationStatus !== "verified") {
        return NextResponse.json(
          { success: false, error: "Results are not verified" },
          { status: 400 },
        );
      }
      // Cannot unverify finalized test
      if (labTest.finalized) {
        return NextResponse.json(
          { success: false, error: "Cannot unverify results for finalized test" },
          { status: 400 },
        );
      }

      await LabTest.findByIdAndUpdate(testId, {
        $set: {
          verificationStatus: "pending",
          "verificationDetails.verifiedBy": null,
          "verificationDetails.verifiedAt": null,
          "verificationDetails.verificationNotes": null,
        },
      });
    }

    const updatedTest = await LabTest.findById(testId)
      .populate("patient", "name patientId phone")
      .populate("doctor", "name specialization")
      .populate("verificationDetails.verifiedBy", "name")
      .populate("results.reportedBy", "name")
      .populate("results.verifiedBy", "name")
      .lean();

    return NextResponse.json({
      success: true,
      data: updatedTest,
      message: verify
        ? "Test results verified successfully"
        : "Result verification removed",
    });
  } catch (error: any) {
    console.error("Error verifying results:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to verify test results",
      },
      { status: 500 },
    );
  }
}
