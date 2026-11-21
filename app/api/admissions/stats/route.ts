// app/api/admissions/stats/route.ts

import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Admission } from "@/lib/models/Admission";
import { authenticateRequest } from "@/lib/auth";

export async function GET(
  request: NextRequest,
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

    const allowedRoles = ["admin", "doctor", "nurse", "receptionist"];
    if (!auth.userRole || !allowedRoles.includes(auth.userRole)) {
      return NextResponse.json(
        { success: false, error: "Forbidden. Insufficient permissions." },
        { status: 403 },
      );
    }

    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);
    const startOfLast24h = new Date(now);
    startOfLast24h.setHours(now.getHours() - 24);

    const [
      activeAdmissions,
      newAdmissions,
      dischargedToday,
      cancelledAdmissions,
      transferredAdmissions,
    ] = await Promise.all([
      Admission.countDocuments({ status: "admitted" }),
      Admission.countDocuments({
        admissionDate: { $gte: startOfLast24h },
        status: "admitted",
      }),
      Admission.countDocuments({
        status: "discharged",
        dischargeDate: { $gte: startOfToday },
      }),
      Admission.countDocuments({ status: "cancelled" }),
      Admission.countDocuments({ status: "transferred" }),
    ]);

    const totalBeds = 100;
    const occupiedBeds = activeAdmissions;
    const awaitingBeds = 0;

    return NextResponse.json({
      success: true,
      data: {
        activeAdmissions,
        newAdmissions,
        dischargedToday,
        cancelledAdmissions,
        transferredAdmissions,
        occupiedBeds,
        totalBeds,
        awaitingBeds,
        bedOccupancy: totalBeds > 0 ? ((occupiedBeds / totalBeds) * 100).toFixed(1) : 0,
      },
    });
  } catch (error: any) {
    console.error("Error fetching admission stats:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch admission stats" },
      { status: 500 },
    );
  }
}
