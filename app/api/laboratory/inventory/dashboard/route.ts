// app/api/laboratory/inventory/dashboard/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProduct } from "@/lib/models/LabProduct";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { LabPurchaseOrder } from "@/lib/models/LabPurchaseOrder";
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
    const now = new Date();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const thirtyDays = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const [
      totalProducts,
      availableStockAgg,
      lowStockCount,
      outOfStockCount,
      expiredCount,
      nearExpiryCount,
      inventoryValueAgg,
      todayConsumptionAgg,
      pendingPO,
      recentMovements,
    ] = await Promise.all([
      LabProduct.countDocuments({ isActive: true }),
      LabProductBatch.aggregate([
        { $match: { status: { $in: ["available", "partial"] } } },
        { $group: { _id: null, total: { $sum: "$availableQuantity" } } },
      ]),
      LabProductBatch.countDocuments({
        availableQuantity: { $gt: 0, $lte: 20 },
        status: { $in: ["available", "partial"] },
      }),
      LabProductBatch.countDocuments({
        $or: [
          { availableQuantity: 0 },
          { status: "depleted" },
        ],
      }),
      LabProductBatch.countDocuments({
        expiryDate: { $lt: now },
        quantity: { $gt: 0 },
      }),
      LabProductBatch.countDocuments({
        expiryDate: { $gte: now, $lte: thirtyDays },
        quantity: { $gt: 0 },
      }),
      LabProductBatch.aggregate([
        { $match: { status: { $in: ["available", "partial"] } } },
        {
          $group: {
            _id: null,
            value: {
              $sum: { $multiply: ["$availableQuantity", "$unitCost"] },
            },
          },
        },
      ]),
      LabStockMovement.aggregate([
        {
          $match: {
            type: "consumption",
            createdAt: { $gte: today, $lt: tomorrow },
          },
        },
        {
          $group: {
            _id: null,
            qty: { $sum: { $abs: "$quantity" } },
            cost: { $sum: { $multiply: [{ $abs: "$quantity" }, "$unitCost"] } },
          },
        },
      ]),
      LabPurchaseOrder.countDocuments({
        status: { $in: ["draft", "ordered", "partial"] },
      }),
      LabStockMovement.find()
        .populate("product", "name productCode")
        .populate("performedBy", "name")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalProducts,
        availableStock: availableStockAgg[0]?.total || 0,
        lowStockItems: lowStockCount,
        outOfStockItems: outOfStockCount,
        expiredItems: expiredCount,
        nearExpiryItems: nearExpiryCount,
        totalInventoryValue: inventoryValueAgg[0]?.value || 0,
        todayConsumption:
          todayConsumptionAgg[0]?.qty || 0,
        todayConsumptionCost: todayConsumptionAgg[0]?.cost || 0,
        pendingPurchaseOrders: pendingPO,
        recentMovements,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load dashboard" },
      { status: 500 },
    );
  }
}