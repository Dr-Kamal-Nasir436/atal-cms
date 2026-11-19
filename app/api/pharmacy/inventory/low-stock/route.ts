// app/api/pharmacy/inventory/low-stock/route.ts
import { NextRequest, NextResponse } from "next/server";
import { MedicineStock } from "@/lib/models/MedicineStock";
import dbConnect from "@/lib/dbConnect";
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

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "all";
    const now = new Date();
    const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // Build base match for active batches (include depleted batches so fully
    // sold-out medicines surface as out_of_stock). Exclude damaged/returned only.
    const match: any = {
      status: { $nin: ["damaged", "returned"] },
    };

    // Aggregate per medicine: sum available stock + earliest expiry
    const pipeline: any[] = [
      { $match: match },
      {
        $lookup: {
          from: "medicines",
          localField: "medicine",
          foreignField: "_id",
          as: "medicineDoc",
        },
      },
      { $unwind: "$medicineDoc" },
      {
        $group: {
          _id: "$medicine",
          name: { $first: "$medicineDoc.name" },
          genericName: { $first: "$medicineDoc.genericName" },
          form: { $first: "$medicineDoc.form" },
          dosage: { $first: "$medicineDoc.dosage" },
          unit: { $first: "$medicineDoc.unit" },
          minimumStock: { $first: "$medicineDoc.minimumStock" },
          reorderLevel: { $first: "$medicineDoc.reorderLevel" },
          totalAvailable: { $sum: "$availableQuantity" },
          totalReserved: { $sum: "$reservedQuantity" },
          totalQuantity: { $sum: "$quantity" },
          earliestExpiry: { $min: "$expiryDate" },
          latestExpiry: { $max: "$expiryDate" },
          batchCount: { $sum: 1 },
          hasExpiredBatch: {
            $max: {
              $cond: [
                { $lt: ["$expiryDate", now] },
                1,
                0,
              ],
            },
          },
          hasNearExpiryBatch: {
            $max: {
              $cond: [
                {
                  $and: [
                    { $gte: ["$expiryDate", now] },
                    { $lte: ["$expiryDate", thirtyDays] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { totalAvailable: 1, name: 1 } },
    ];

    let rows = await MedicineStock.aggregate(pipeline);

    // Classify each medicine
    const result = rows.map((r: any) => {
      const threshold = r.minimumStock ?? 20;
      const reorderLevel = r.reorderLevel ?? threshold;
      const available = r.totalAvailable ?? 0;
      let alertType: string = "ok";
      if (available <= 0) alertType = "out_of_stock";
      else if (available <= reorderLevel) alertType = "low_stock";
      if (r.hasExpiredBatch) alertType = "expired";
      return {
        medicineId: String(r._id),
        name: r.name,
        genericName: r.genericName,
        form: r.form,
        dosage: r.dosage,
        unit: r.unit,
        available: available,
        reserved: r.totalReserved ?? 0,
        onHand: r.totalQuantity ?? 0,
        minimumStock: threshold,
        reorderLevel,
        earliestExpiry: r.earliestExpiry,
        batchCount: r.batchCount,
        alertType,
      };
    });

    // Filter by requested type
    let filtered = result;
    if (type === "low") filtered = result.filter((r) => r.alertType === "low_stock");
    else if (type === "out") filtered = result.filter((r) => r.alertType === "out_of_stock");
    else if (type === "near-expiry") filtered = result.filter((r) => (r.earliestExpiry && r.earliestExpiry >= now && r.earliestExpiry <= thirtyDays));
    else if (type === "expired") filtered = result.filter((r) => r.alertType === "expired");
    else if (type === "negative") filtered = result.filter((r) => r.available < 0);

    const counts = {
      low: result.filter((r) => r.alertType === "low_stock").length,
      out: result.filter((r) => r.alertType === "out_of_stock").length,
      nearExpiry: result.filter((r) => r.earliestExpiry && r.earliestExpiry >= now && r.earliestExpiry <= thirtyDays).length,
      expired: result.filter((r) => r.alertType === "expired").length,
      total: result.filter((r) => r.alertType !== "ok").length,
    };

    return NextResponse.json({
      success: true,
      data: filtered,
      counts,
      total: filtered.length,
    });
  } catch (error: any) {
    console.error("Error fetching low-stock items:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch low stock items",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}