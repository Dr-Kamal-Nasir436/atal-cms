// app/laboratory/tests/[id]/verify-results/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabTest } from "@/lib/models/LabTest";
import { authenticateRequest } from "@/lib/auth";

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

    // Only lab technicians and admins can verify results
    if (auth.userRole !== "lab_technician" && auth.userRole !== "admin") {
      return NextResponse.json(
        {
          success: false,
          error: "Only lab technicians and admins can verify test results.",
        },
        { status: 403 },
      );
    }

    const { id: testId } = await params;
    const body = await request.json();
    const { verify = true, notes } = body;

    const test = await LabTest.findById(testId);
    if (!test) {
      return NextResponse.json(
        { success: false, error: "Lab test not found" },
        { status: 404 },
      );
    }

    if (test.status === "cancelled") {
      return NextResponse.json(
        { success: false, error: "Cannot verify results for cancelled test" },
        { status: 400 },
      );
    }

    if (!test.results || !test.results.parameters || test.results.parameters.length === 0) {
      return NextResponse.json(
        { success: false, error: "No results found to verify" },
        { status: 400 },
      );
    }

    if (verify) {
      if (test.verificationStatus === "verified") {
        return NextResponse.json(
          {
            success: false,
            error: "Results have already been verified",
            alreadyVerified: true,
          },
          { status: 400 },
        );
      }

      test.verificationStatus = "verified";
      test.verificationDetails = {
        verifiedBy: new (require("mongoose").Types.ObjectId)(auth.userId),
        verifiedAt: new Date(),
        verificationNotes: notes || "",
      };
    } else {
      if (test.verificationStatus !== "verified") {
        return NextResponse.json(
          {
            success: false,
            error: "Results are not currently verified",
          },
          { status: 400 },
        );
      }

      test.verificationStatus = "pending";
      test.verificationDetails = {
        verifiedBy: undefined as any,
        verifiedAt: undefined as any,
        verificationNotes: notes || "",
      };
    }

    await test.save();

    const updatedTest = await LabTest.findById(testId)
      .populate("patient", "name patientId phone")
      .populate("doctor", "name specialization")
      .populate("results.reportedBy", "name")
      .populate("verificationDetails.verifiedBy", "name")
      .lean();

    return NextResponse.json({
      success: true,
      data: updatedTest,
      message: verify
        ? "Test results verified successfully"
        : "Result verification removed",
    });
  } catch (error: any) {
    console.error("Error verifying test results:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to verify test results",
      },
      { status: 500 },
    );
  }
}
