// app/api/admin/users/requests/[id]/reject/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { authenticateRequest } from "@/lib/auth";
import { AdminApprovalRequest } from "@/lib/models/AdminApprovalRequest";
import { User } from "@/lib/models/User";
import { APILog } from "@/lib/models/APILog";
import mongoose from "mongoose";

async function getClientInfo(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  return { ipAddress: ip.split(",")[0]?.trim() || "unknown", userAgent };
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { ipAddress, userAgent } = await getClientInfo(request);

  try {
    await dbConnect();

    const auth = await authenticateRequest(request);
    if (!auth.success || !auth.userId) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please login again." },
        { status: 401 },
      );
    }

    if (auth.userRole !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Admin access required." },
        { status: 403 },
      );
    }

    const { id: requestId } = await params;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return NextResponse.json(
        { success: false, error: "Invalid request ID" },
        { status: 400 },
      );
    }

    const body = await request.json();
    const { reason } = body;

    if (!reason || !reason.trim()) {
      return NextResponse.json(
        { success: false, error: "Rejection reason is required" },
        { status: 400 },
      );
    }

    const requestDoc = await AdminApprovalRequest.findById(requestId);

    if (!requestDoc) {
      return NextResponse.json(
        { success: false, error: "Admin request not found" },
        { status: 404 },
      );
    }

    if (requestDoc.status !== "pending") {
      return NextResponse.json(
        { success: false, error: `Request is already ${requestDoc.status}` },
        { status: 409 },
      );
    }

    requestDoc.status = "rejected";
    requestDoc.rejectionReason = reason.trim();
    requestDoc.approverId = new mongoose.Types.ObjectId(auth.userId);
    requestDoc.decisionAt = new Date();
    await requestDoc.save();

    await APILog.create({
      userId: auth.userId,
      activityType: "admin_action",
      metadata: {
        endpoint: "/api/admin/users/requests/[id]/reject",
        action: "reject",
        requestId,
        requestedEmail: requestDoc.requestedEmail,
        requestedName: requestDoc.requestedName,
        reason: reason.trim(),
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      data: {
        _id: requestDoc._id,
        status: requestDoc.status,
        decisionAt: requestDoc.decisionAt,
        approverId: auth.userId,
        requestedName: requestDoc.requestedName,
        requestedEmail: requestDoc.requestedEmail,
      },
      message: "Admin request rejected successfully.",
    });
  } catch (error: any) {
    console.error("Error rejecting admin request:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to reject admin request" },
      { status: 500 },
    );
  }
}
