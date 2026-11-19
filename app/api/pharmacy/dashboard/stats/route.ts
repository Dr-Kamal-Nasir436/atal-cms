// app/api/pharmacy/dashboard/stats/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Prescription } from "@/lib/models/Prescription";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { getTokenPayload } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isPharmacist = payload.role === "pharmacist";

  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

    const [
      pendingPrescriptions,
      lowStockCount,
      dispensedToday,
      todaySalesAgg,
      activePatients,
    ] = await Promise.all([
      Prescription.countDocuments({
        status: { $in: ["active", "pending"] },
        dispensingStatus: { $in: ["pending", "partial"] },
      }),
      // Low stock = batches where availableQuantity <= reorder threshold
      MedicineStock.countDocuments({
        availableQuantity: { $lte: 20 },
        status: { $in: ["available", "partial"] },
        quantity: { $gt: 0 },
      }),
      Prescription.countDocuments({
        dispensingStatus: "full",
        dispensedDate: { $gte: startOfDay, $lt: endOfDay },
      }),
      PharmacySale.aggregate([
        {
          $match: {
            saleDate: { $gte: startOfDay, $lt: endOfDay },
            status: "completed",
          },
        },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$totalAmount" },
            count: { $sum: 1 },
          },
        },
      ]),
      Prescription.distinct("patient", {
        prescribedDate: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      }),
    ]);

    // Pharmacists don't see revenue totals
    const responseData: any = {
      pendingPrescriptions,
      lowStockMedicines: lowStockCount,
      dispensedToday,
      todayTransactions: todaySalesAgg[0]?.count || 0,
      activePatients: activePatients.length,
    };

    if (!isPharmacist) {
      responseData.totalRevenue = Math.round(todaySalesAgg[0]?.totalRevenue || 0);
    }

    return NextResponse.json({
      success: true,
      data: responseData,
    });
  } catch (error: any) {
    console.error("Error fetching dashboard stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard stats", details: error.message },
      { status: 500 },
    );
  }
}