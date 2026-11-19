// app/api/appointments/available-slots/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Appointment } from "@/lib/models/Appointment";
import { jwtVerify } from "jose";
import { isSameDay } from "date-fns";

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-this";

async function verifyToken(token: string) {
  try {
    const secret = new TextEncoder().encode(JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch (error) {
    return null;
  }
}

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "receptionist" ||
      payload.role === "doctor" ||
      payload.role === "pharmacist"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const doctorId = searchParams.get("doctorId");
    const date = searchParams.get("date");
    const duration = parseInt(searchParams.get("duration") || "20");
    const limit = parseInt(searchParams.get("limit") || "20");

    if (!doctorId || !date) {
      return NextResponse.json(
        { success: false, error: "doctorId and date are required" },
        { status: 400 },
      );
    }

    const appointmentDate = new Date(date);
    const slots = await Appointment.getAvailableSlots(doctorId, appointmentDate, duration, limit);

    // Filter out past slots for today
    const now = new Date();
    const filteredSlots = slots.filter((slot) => {
      if (isSameDay(appointmentDate, now)) {
        return slot.startTime > now;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      data: filteredSlots,
    });
  } catch (error: any) {
    console.error("Error fetching available slots:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch available slots" },
      { status: 500 },
    );
  }
}

async function getTokenPayload(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.split(" ")[1];
  return await verifyToken(token);
}