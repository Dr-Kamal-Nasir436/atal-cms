// app/api/admin/users/requests/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { authenticateRequest } from "@/lib/auth";
import { AdminApprovalRequest, IAdminApprovalRequest } from "@/lib/models/AdminApprovalRequest";
import { User } from "@/lib/models/User";
import { APILog } from "@/lib/models/APILog";
import { z } from "zod";
import mongoose from "mongoose";

const createRequestSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  username: z.string().min(3, "Username must be at least 3 characters").max(50),
  phone: z.string().min(10, "Phone number must be at least 10 digits").max(15),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
      "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character",
    ),
  department: z.string().min(1, "Department is required").optional(),
  designation: z.string().min(1, "Designation is required").optional(),
  notes: z.string().optional(),
});

async function getClientInfo(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const userAgent = request.headers.get("user-agent") || "unknown";
  return { ipAddress: ip.split(",")[0]?.trim() || "unknown", userAgent };
}

export async function GET(request: NextRequest) {
  const { ipAddress, userAgent } = await getClientInfo(request);

  try {
    await dbConnect();

    const auth = await authenticateRequest(request);
    if (!auth.success || !auth.userId) {
      await APILog.create({
        userId: "unknown",
        activityType: "unauthorized",
        metadata: { endpoint: "/api/admin/users/requests", action: "list" },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please login again." },
        { status: 401 },
      );
    }

    if (auth.userRole !== "admin") {
      await APILog.create({
        userId: auth.userId,
        activityType: "authorization",
        metadata: {
          endpoint: "/api/admin/users/requests",
          action: "list",
          userRole: auth.userRole,
          requiredRole: "admin",
        },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "Forbidden. Admin access required." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const skip = (page - 1) * limit;

    const filter: any = {};

    if (status && status !== "all") {
      filter.status = status;
    }

    if (search) {
      const searchRegex = new RegExp(search, "i");
      filter.$or = [
        { requestedName: searchRegex },
        { requestedEmail: searchRegex },
        { requestedUsername: searchRegex },
      ];
    }

    const [requests, total] = await Promise.all([
      AdminApprovalRequest.find(filter)
        .populate("requesterId", "name email role")
        .populate("approverId", "name email role")
        .populate("linkedUserId", "name email role")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AdminApprovalRequest.countDocuments(filter),
    ]);

    await APILog.create({
      userId: auth.userId,
      activityType: "api_request",
      metadata: {
        endpoint: "/api/admin/users/requests",
        action: "list",
        count: requests.length,
        total,
        filter: { status, search },
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      data: requests,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPrevPage: page > 1,
      },
    });
  } catch (error: any) {
    console.error("Error fetching admin requests:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch admin requests" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  const { ipAddress, userAgent } = await getClientInfo(request);

  try {
    await dbConnect();

    const auth = await authenticateRequest(request);
    if (!auth.success || !auth.userId) {
      await APILog.create({
        userId: "unknown",
        activityType: "unauthorized",
        metadata: { endpoint: "/api/admin/users/requests", action: "create" },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please login again." },
        { status: 401 },
      );
    }

    if (auth.userRole !== "admin") {
      await APILog.create({
        userId: auth.userId,
        activityType: "authorization",
        metadata: {
          endpoint: "/api/admin/users/requests",
          action: "create",
          userRole: auth.userRole,
          requiredRole: "admin",
        },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "Forbidden. Admin access required." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const validation = createRequestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const {
      name,
      email,
      username,
      phone,
      password,
      department,
      designation,
      notes,
    } = validation.data;

    // Check for duplicate email in users
    const existingUserByEmail = await User.findOne({
      email: email.toLowerCase(),
    });
    if (existingUserByEmail) {
      await APILog.create({
        userId: auth.userId,
        activityType: "authorization",
        metadata: {
          endpoint: "/api/admin/users/requests",
          action: "create",
          error: "duplicate_email",
          requestedEmail: email,
        },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 },
      );
    }

    // Check for duplicate username in users
    const existingUserByUsername = await User.findOne({
      employeeId: username,
    });
    if (existingUserByUsername) {
      await APILog.create({
        userId: auth.userId,
        activityType: "authorization",
        metadata: {
          endpoint: "/api/admin/users/requests",
          action: "create",
          error: "duplicate_username",
          requestedUsername: username,
        },
        ipAddress,
        userAgent,
      });
      return NextResponse.json(
        { success: false, error: "A user with this username already exists" },
        { status: 409 },
      );
    }

    // Check for duplicate pending request with same email
    const existingPendingRequest = await AdminApprovalRequest.findOne({
      requestedEmail: email.toLowerCase(),
      status: "pending",
    });
    if (existingPendingRequest) {
      return NextResponse.json(
        {
          success: false,
          error: "A pending approval request already exists for this email",
        },
        { status: 409 },
      );
    }

    // Check for duplicate pending request with same username
    const existingPendingUsername = await AdminApprovalRequest.findOne({
      requestedUsername: username,
      status: "pending",
    });
    if (existingPendingUsername) {
      return NextResponse.json(
        {
          success: false,
          error: "A pending approval request already exists for this username",
        },
        { status: 409 },
      );
    }

    // Get requester info
    const requester = await User.findById(auth.userId).select(
      "name email role",
    );

    if (!requester) {
      return NextResponse.json(
        { success: false, error: "Requester not found" },
        { status: 404 },
      );
    }

    // Create the approval request
    const approvalRequest = await AdminApprovalRequest.create({
      requesterId: new mongoose.Types.ObjectId(auth.userId),
      requesterName: requester.name,
      requesterEmail: requester.email,
      requestedName: name,
      requestedEmail: email.toLowerCase(),
      requestedUsername: username,
      requestedPhone: phone,
      requestedRole: "admin",
      requestedDepartment: department || undefined,
      requestedDesignation: designation || undefined,
      requestedNotes: notes || undefined,
      status: "pending",
    });

    await APILog.create({
      userId: auth.userId,
      activityType: "api_request",
      metadata: {
        endpoint: "/api/admin/users/requests",
        action: "create",
        requestId: approvalRequest._id,
        requestedEmail: email,
        requestedRole: "admin",
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          _id: approvalRequest._id,
          status: approvalRequest.status,
          requestedName: approvalRequest.requestedName,
          requestedEmail: approvalRequest.requestedEmail,
          requestedUsername: approvalRequest.requestedUsername,
          createdAt: approvalRequest.createdAt,
        },
        message: "Admin creation request submitted successfully. It is pending approval.",
      },
      { status: 201 },
    );
  } catch (error: any) {
    console.error("Error creating admin request:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create admin request" },
      { status: 500 },
    );
  }
}
