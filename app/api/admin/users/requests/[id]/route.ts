// app/api/admin/users/requests/[id]/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { authenticateRequest } from "@/lib/auth";
import { AdminApprovalRequest, IAdminApprovalRequest } from "@/lib/models/AdminApprovalRequest";
import { User } from "@/lib/models/User";
import { APILog } from "@/lib/models/APILog";
import mongoose from "mongoose";

async function getClientInfo(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  return { ipAddress: ip.split(",")[0]?.trim() || "unknown", userAgent };
}

export async function GET(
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

    const requestDoc = (await AdminApprovalRequest.findById(requestId)
      .populate("requesterId", "name email role")
      .populate("approverId", "name email role")
      .populate("linkedUserId", "name email role")
      .lean()) as unknown as IAdminApprovalRequest & { _id: any };

    if (!requestDoc) {
      return NextResponse.json(
        { success: false, error: "Admin request not found" },
        { status: 404 },
      );
    }

    await APILog.create({
      userId: auth.userId,
      activityType: "api_request",
      metadata: {
        endpoint: "/api/admin/users/requests/[id]",
        action: "view",
        requestId,
        requestStatus: requestDoc.status,
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      data: requestDoc,
    });
  } catch (error: any) {
    console.error("Error fetching admin request:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch admin request" },
      { status: 500 },
    );
  }
}
