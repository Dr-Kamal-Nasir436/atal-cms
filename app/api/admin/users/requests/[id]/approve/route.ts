// app/api/admin/users/requests/[id]/approve/route.ts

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

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const requestDoc = await AdminApprovalRequest.findById(requestId).session(session);

      if (!requestDoc) {
        await session.abortTransaction();
        session.endSession();
        return NextResponse.json(
          { success: false, error: "Admin request not found" },
          { status: 404 },
        );
      }

      if (requestDoc.status !== "pending") {
        await session.abortTransaction();
        session.endSession();
        return NextResponse.json(
          { success: false, error: `Request is already ${requestDoc.status}` },
          { status: 409 },
        );
      }

      // Check if user already exists by email
      const existingUserByEmail = await User.findOne({
        email: requestDoc.requestedEmail,
      }).session(session);

      if (existingUserByEmail) {
        await session.abortTransaction();
        session.endSession();
        return NextResponse.json(
          { success: false, error: "A user with this email already exists" },
          { status: 409 },
        );
      }

      // Check if username/employeeId already exists
      const existingUserByUsername = await User.findOne({
        employeeId: requestDoc.requestedUsername,
      }).session(session);

      if (existingUserByUsername) {
        await session.abortTransaction();
        session.endSession();
        return NextResponse.json(
          { success: false, error: "A user with this username already exists" },
          { status: 409 },
        );
      }

      // Check if admin with same name exists (allow duplicates but warn)
      // Generate a temporary password - user will reset on first login
      const tempPassword = Math.random().toString(36).slice(-12) + "A1!";

      // Create the admin user
      const newAdmin = await User.create(
        [
          {
            name: requestDoc.requestedName,
            email: requestDoc.requestedEmail,
            employeeId: requestDoc.requestedUsername,
            password: tempPassword,
            phone: requestDoc.requestedPhone || "",
            role: "admin",
            department: requestDoc.requestedDepartment || undefined,
            designation: requestDoc.requestedDesignation || undefined,
            active: true,
            approved: true,
            permissions: ["manage_admin_users"],
          },
        ],
        { session },
      );

      const newAdminUser = newAdmin[0];

      // Update the request document
      requestDoc.status = "approved";
      requestDoc.approverId = new mongoose.Types.ObjectId(auth.userId);
      requestDoc.approvalReason = reason || "Approved without reason";
      requestDoc.decisionAt = new Date();
      requestDoc.linkedUserId = newAdminUser._id;
      await requestDoc.save({ session });

      await session.commitTransaction();
      session.endSession();

      await APILog.create({
        userId: auth.userId,
        activityType: "admin_action",
        metadata: {
          endpoint: "/api/admin/users/requests/[id]/approve",
          action: "approve",
          requestId,
          linkedUserId: newAdminUser._id,
          requestedEmail: requestDoc.requestedEmail,
          requestedName: requestDoc.requestedName,
          reason,
        },
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        success: true,
        data: {
          _id: requestDoc._id,
          status: requestDoc.status,
          linkedUserId: newAdminUser._id,
          decisionAt: requestDoc.decisionAt,
          approverId: auth.userId,
          requestedName: requestDoc.requestedName,
          requestedEmail: requestDoc.requestedEmail,
        },
        message: "Admin user created and request approved successfully.",
      });
    } catch (error: any) {
      await session.abortTransaction();
      session.endSession();
      throw error;
    }
  } catch (error: any) {
    console.error("Error approving admin request:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to approve admin request" },
      { status: 500 },
    );
  }
}
