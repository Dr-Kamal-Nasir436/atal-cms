// app/api/finance-manager/employees/route.ts
import { NextRequest, NextResponse } from "next/server";
import { User } from "@/lib/models/User";
import dbConnect from "@/lib/dbConnect";
import { FinanceEmployeeSchema } from "@/lib/schemas/employeeSchema";
import { jwtVerify } from "jose";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-this";

async function getUserInfo(request: NextRequest) {
  let userId = request.headers.get("x-user-id");
  let userRole = request.headers.get("x-user-role");
  let userName = request.headers.get("x-user-name");

  if (!userId || !userRole) {
    try {
      let token = request.headers.get("authorization")?.replace("Bearer ", "");
      if (!token) {
        token = request.cookies.get("accessToken")?.value;
      }

      if (token && JWT_SECRET) {
        const secret = new TextEncoder().encode(JWT_SECRET);
        const { payload } = await jwtVerify(token, secret);

        if (!userId) userId = payload.id as string;
        if (!userRole) userRole = payload.role as string;
        if (!userName) userName = payload.name as string;
      }
    } catch (error) {
      console.error("Error extracting user from token:", error);
    }
  }

  return { userId, userRole, userName };
}

function getDuplicateField(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const withCode = error as { code?: unknown; keyPattern?: Record<string, unknown> };
  if (withCode.code !== 11000) return null;
  return Object.keys(withCode.keyPattern || {})[0] || "field";
}

type SafeUserData = Omit<
  InstanceType<typeof User>,
  "password" | "refreshTokens"
>;

export async function GET(request: NextRequest) {
  console.log("GET /api/finance-manager/employees called");
  await dbConnect();

  try {
    const { userId, userRole } = await getUserInfo(request);

    if (!userId || !userRole) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (userRole !== "finance_manager" && userRole !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("active") === "true";
    const approvedOnly = searchParams.get("approved") === "true";

    const query: Record<string, unknown> = {};
    if (activeOnly) query.active = true;
    if (approvedOnly) query.approved = true;

    console.log("Querying employees from database");
    const employees: SafeUserData[] = await User.find(
      query,
      "-password -refreshTokens",
    );
    console.log("Found employees count:", employees.length);
    return NextResponse.json({ success: true, data: employees });
  } catch (error: unknown) {
    console.error("Failed to fetch employees:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to fetch employees";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  await dbConnect();

  try {
    const { userId, userRole } = await getUserInfo(request);

    if (!userId || !userRole) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (userRole !== "finance_manager" && userRole !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const validation = FinanceEmployeeSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Validation failed",
          details: validation.error.format(),
        },
        { status: 400 },
      );
    }

    const existingUser = await User.findOne({ email: body.email }).lean();
    if (existingUser && body.email) {
      return NextResponse.json(
        { success: false, error: "Email already exists" },
        { status: 400 },
      );
    }

    const createData: Record<string, unknown> = {
      name: body.name,
      phone: body.phone,
      role: body.role,
      department: body.department || "General",
      designation: body.designation || "Staff",
      active: true,
      approved: true,
      markedOnlyAccess: false,
    };

    if (body.email) {
      createData.email = body.email;
    }

    if (body.joiningDate) {
      createData.joiningDate = new Date(body.joiningDate);
    }

    if (body.availability) {
      createData.availability = {
        days: ["monday", "tuesday", "wednesday", "thursday", "friday"],
        startTime: body.availability.startTime || "09:00",
        endTime: body.availability.endTime || "17:00",
        breakStart: body.availability.breakStart || "13:00",
        breakEnd: body.availability.breakEnd || "14:00",
      };
    }

    const newEmployee = await User.create(createData);

    const userObject = newEmployee.toObject();
    const { password, refreshTokens, ...employeeWithoutSensitive } = userObject;

    return NextResponse.json(
      { success: true, data: employeeWithoutSensitive },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("Failed to create employee:", error);

    const duplicateField = getDuplicateField(error);
    if (duplicateField) {
      return NextResponse.json(
        { success: false, error: `${duplicateField} already exists.` },
        { status: 400 },
      );
    }

    const errorMessage =
      error instanceof Error ? error.message : "Failed to create employee";
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 },
    );
  }
}