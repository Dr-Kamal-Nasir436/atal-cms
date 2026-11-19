// app/api/laboratory/inventory/search/route.ts
// Fast product search for quick-stock / barcode scanning.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProduct } from "@/lib/models/LabProduct";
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
    const q = searchParams.get("q") || "";
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 50);

    const filter: any = { isActive: true };
    if (q.trim() && q.length >= 1) {
      const re = new RegExp(q, "i");
      filter.$or = [
        { name: re },
        { genericName: re },
        { productCode: re },
        { barcode: re },
      ];
    }

    const products = await LabProduct.find(filter)
      .populate("supplier", "name")
      .sort({ name: 1 })
      .limit(limit)
      .lean();

    const enhanced = await Promise.all(
      products.map(async (p: any) => {
        const stock = await LabProductBatch.find({
          product: p._id,
          availableQuantity: { $gt: 0 },
          status: { $in: ["available", "partial"] },
        })
          .select("batchNumber expiryDate availableQuantity unitCost")
          .sort({ expiryDate: 1 })
          .lean();
        return {
          ...p,
          stock,
          totalStock: stock.reduce(
            (s: number, b: any) => s + b.availableQuantity,
            0,
          ),
        };
      }),
    );

    return NextResponse.json({ success: true, data: enhanced });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Search failed" },
      { status: 500 },
    );
  }
}