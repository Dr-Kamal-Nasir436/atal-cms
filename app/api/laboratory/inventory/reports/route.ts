// app/api/laboratory/inventory/reports/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProduct } from "@/lib/models/LabProduct";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { requireLabInventory } from "@/lib/lab/inventory-auth";

export async function GET(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabInventory(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "stock";
    const now = new Date();
    const thirty = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    if (type === "stock" || type === "valuation") {
      const rows = await LabProductBatch.aggregate([
        { $match: { status: { $in: ["available", "partial"] } } },
        {
          $lookup: {
            from: "labproducts",
            localField: "product",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        {
          $project: {
            productName: "$product.name",
            productCode: "$product.productCode",
            category: "$product.category",
            batchNumber: 1,
            expiryDate: 1,
            availableQuantity: 1,
            unitCost: 1,
            value: { $multiply: ["$availableQuantity", "$unitCost"] },
          },
        },
        { $sort: { productName: 1 } },
      ]);
      const totalValue = rows.reduce((s: number, r: any) => s + r.value, 0);
      return NextResponse.json({
        success: true,
        data: { rows, totalValue },
      });
    }

    if (type === "expiry") {
      const rows = await LabProductBatch.find({
        expiryDate: { $lte: thirty },
        quantity: { $gt: 0 },
      })
        .populate("product", "name productCode category")
        .sort({ expiryDate: 1 })
        .lean();
      return NextResponse.json({ success: true, data: rows });
    }

    if (type === "consumption" || type === "wastage") {
      const matchType = type === "wastage" ? "damage" : "consumption";
      const rows = await LabStockMovement.aggregate([
        { $match: { type: matchType } },
        {
          $lookup: {
            from: "labproducts",
            localField: "product",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        {
          $group: {
            _id: "$product.name",
            quantity: { $sum: { $abs: "$quantity" } },
            cost: { $sum: { $multiply: [{ $abs: "$quantity" }, "$unitCost"] } },
          },
        },
        { $sort: { cost: -1 } },
      ]);
      return NextResponse.json({ success: true, data: rows });
    }

    return NextResponse.json(
      { success: false, error: "Unknown report type" },
      { status: 400 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Report failed" },
      { status: 500 },
    );
  }
}