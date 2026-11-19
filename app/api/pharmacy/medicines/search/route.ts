// app/api/pharmacy/medicines/search/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { getTokenPayload } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head", "doctor", "receptionist"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q") || "";
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);
    const includeStock = searchParams.get("includeStock") === "true";

    if (!q.trim() || q.length < 2) {
      if (includeStock) {
        return getMedicinesWithStock({}, limit);
      }
      const medicines = await Medicine.find({ isActive: true })
        .sort({ name: 1 })
        .limit(limit)
        .lean();
      return NextResponse.json({ success: true, data: medicines });
    }

    const searchRegex = new RegExp(q, "i");
    const matchQuery: any = {
      isActive: true,
      $or: [
        { name: searchRegex },
        { genericName: searchRegex },
        { brandName: searchRegex },
        { barcode: searchRegex },
        { medicineId: searchRegex },
        { productCode: searchRegex },
        { strength: searchRegex },
        { form: searchRegex },
        { dosage: searchRegex },
      ],
    };

    if (includeStock) {
      return getMedicinesWithStock(matchQuery, limit);
    }

    const medicines = await Medicine.find(matchQuery)
      .sort({ name: 1 })
      .limit(limit)
      .lean();
    return NextResponse.json({ success: true, data: medicines });
  } catch (error: any) {
    console.error("Error searching medicines:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to search medicines" },
      { status: 500 },
    );
  }
}

// Single aggregation to avoid N+1: fetch medicines with their active stock batches
async function getMedicinesWithStock(matchQuery: any, limit: number) {
  const now = new Date();
  const pipeline: any[] = [
    { $match: matchQuery },
    { $sort: { name: 1 } },
    { $limit: limit },
    {
      $lookup: {
        from: "medicinestocks",
        let: { medId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$medicine", "$$medId"] },
                  { $gt: ["$availableQuantity", 0] },
                  { $gt: ["$expiryDate", now] },
                  { $in: ["$status", ["available", "partial"]] },
                ],
              },
            },
          },
          { $sort: { expiryDate: 1 } },
          {
            $project: {
              batchNumber: 1,
              lotNumber: 1,
              expiryDate: 1,
              availableQuantity: 1,
              quantity: 1,
              unitCost: 1,
              sellingPrice: 1,
              supplier: 1,
              receivedDate: 1,
            },
          },
        ],
        as: "stock",
      },
    },
    {
      $addFields: {
        totalStock: { $sum: "$stock.availableQuantity" },
      },
    },
  ];

  const medicines = await Medicine.aggregate(pipeline);
  return NextResponse.json({ success: true, data: medicines });
}