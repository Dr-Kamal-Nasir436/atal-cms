// app/api/laboratory/inventory/batches/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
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
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
    const product = searchParams.get("product");
    const status = searchParams.get("status");
    const filter = searchParams.get("filter"); // expiring | expired | low
    const skip = (page - 1) * limit;

    const now = new Date();
    const thirty = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const query: any = {};
    if (product) query.product = product;
    if (status) query.status = status;

    if (filter === "expiring") {
      query.expiryDate = { $gte: now, $lte: thirty };
      query.quantity = { $gt: 0 };
    } else if (filter === "expired") {
      query.expiryDate = { $lt: now };
      query.quantity = { $gt: 0 };
    } else if (filter === "low") {
      query.availableQuantity = { $gt: 0, $lte: 20 };
    }

    const batches = await LabProductBatch.find(query)
      .populate("product", "name productCode unit category")
      .populate("supplier", "name")
      .sort({ expiryDate: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await LabProductBatch.countDocuments(query);
    return NextResponse.json({
      success: true,
      data: batches,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load batches" },
      { status: 500 },
    );
  }
}