import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { AttendanceRecord } from "@/lib/models/AttendanceRecord";
import { User } from "@/lib/models/User";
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

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const date = searchParams.get("date");
    const employeeId = searchParams.get("employeeId");
    const status = searchParams.get("status");

    const query: any = {};

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      query.date = { $gte: startOfDay, $lte: endOfDay };
    }

    if (employeeId) {
      query.employeeId = employeeId;
    }

    if (status) {
      query.status = status;
    }

    const records = await AttendanceRecord.find(query).sort({ date: -1 });

    return NextResponse.json({
      success: true,
      data: records.map((record: any) => ({
        id: record._id.toString(),
        employeeId: record.employeeId,
        employeeName: record.employeeName,
        date: record.date,
        status: record.status,
        startTime: record.startTime,
        endTime: record.endTime,
        workHours: record.workHours,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      })),
    });
  } catch (error) {
    console.error("Error fetching attendance records:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch attendance records" },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await dbConnect();

    const { userId, userRole, userName } = await getUserInfo(request);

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
    const { records } = body;

    if (!records || !Array.isArray(records)) {
      return NextResponse.json(
        { success: false, error: "Records array is required" },
        { status: 400 },
      );
    }

    const results = [];
    for (const record of records) {
      const { employeeId, employeeName, date, status, startTime, endTime, workHours } = record;

      const existing = await AttendanceRecord.findOne({
        employeeId,
        date: new Date(date),
      });

      if (existing) {
        existing.status = status;
        existing.startTime = startTime;
        existing.endTime = endTime;
        existing.workHours = workHours;
        await existing.save();
        results.push(existing);
      } else {
        const newRecord = new AttendanceRecord({
          employeeId,
          employeeName,
          date: new Date(date),
          status,
          startTime,
          endTime,
          workHours,
          createdBy: userId,
        });
        await newRecord.save();
        results.push(newRecord);
      }
    }

    return NextResponse.json({
      success: true,
      data: results,
      message: `${results.length} attendance record(s) saved`,
    });
  } catch (error) {
    console.error("Error saving attendance records:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save attendance records" },
      { status: 500 },
    );
  }
}