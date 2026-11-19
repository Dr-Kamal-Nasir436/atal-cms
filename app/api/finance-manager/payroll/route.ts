import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { AttendanceRecord } from "@/lib/models/AttendanceRecord";
import { jwtVerify } from "jose";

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

      if (token && process.env.JWT_SECRET) {
        const secret = new TextEncoder().encode(process.env.JWT_SECRET);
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

export async function POST(request: NextRequest) {
  try {
    await dbConnect();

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
    const { date, records } = body;

    if (!date) {
      return NextResponse.json(
        { success: false, error: "Date is required" },
        { status: 400 },
      );
    }

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const attendanceRecords = await AttendanceRecord.find({
      date: { $gte: startOfDay, $lte: endOfDay },
    });

    const hourlyRate = 10; // Default hourly rate - can be made configurable

    const breakdown = attendanceRecords.map((record: any) => ({
      employeeId: record.employeeId,
      employeeName: record.employeeName,
      status: record.status,
      workHours: record.workHours,
      hourlyRate,
      amount: record.workHours * hourlyRate,
    }));

    const totalWorkHours = breakdown.reduce(
      (sum: number, emp: any) => sum + emp.workHours,
      0,
    );
    const totalAmount = totalWorkHours * hourlyRate;

    return NextResponse.json({
      success: true,
      data: {
        date,
        totalEmployees: breakdown.length,
        totalWorkHours,
        totalAmount,
        hourlyRate,
        breakdown,
        generatedBy: userId,
        generatedAt: new Date(),
      },
    });
  } catch (error) {
    console.error("Error generating payroll:", error);
    return NextResponse.json(
      { success: false, error: "Failed to generate payroll" },
      { status: 500 },
    );
  }
}