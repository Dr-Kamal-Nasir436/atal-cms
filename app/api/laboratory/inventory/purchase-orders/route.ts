// app/api/laboratory/inventory/purchase-orders/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabPurchaseOrder } from "@/lib/models/LabPurchaseOrder";
import { LabProduct } from "@/lib/models/LabProduct";
import { Supplier } from "@/lib/models/Supplier";
import { requireLabInventory, requireLabPurchasing } from "@/lib/lab/inventory-auth";
import { z } from "zod";

const orderSchema = z.object({
  supplier: z.string().min(1),
  expectedDeliveryDate: z.string().optional(),
  items: z
    .array(
      z.object({
        product: z.string().min(1),
        quantity: z.number().min(1),
        unitCost: z.number().min(0),
      }),
    )
    .min(1),
  taxAmount: z.number().min(0).default(0),
  discountAmount: z.number().min(0).default(0),
  notes: z.string().optional(),
});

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
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const status = searchParams.get("status");
    const skip = (page - 1) * limit;
    const query: any = {};
    if (status) query.status = status;
    const orders = await LabPurchaseOrder.find(query)
      .populate("supplier", "name contactPerson phone")
      .populate("createdBy", "name")
      .populate("receivedBy", "name")
      .sort({ orderDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    const total = await LabPurchaseOrder.countDocuments(query);
    return NextResponse.json({
      success: true,
      data: orders,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load orders" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabPurchasing(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const body = await req.json();
    const v = orderSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: v.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }
    const supplier = await Supplier.findById(v.data.supplier);
    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }
    for (const item of v.data.items) {
      const p = await LabProduct.findById(item.product);
      if (!p) {
        return NextResponse.json(
          { success: false, error: `Product not found: ${item.product}` },
          { status: 404 },
        );
      }
    }
    const items = v.data.items.map((it) => ({
      product: it.product,
      quantity: it.quantity,
      unitCost: it.unitCost,
      totalCost: it.quantity * it.unitCost,
      receivedQuantity: 0,
      status: "pending" as const,
    }));
    const subtotal = items.reduce((s, i) => s + i.totalCost, 0);
    const totalAmount =
      subtotal + (v.data.taxAmount || 0) - (v.data.discountAmount || 0);
    const order = await LabPurchaseOrder.create({
      supplier: v.data.supplier,
      expectedDeliveryDate: v.data.expectedDeliveryDate
        ? new Date(v.data.expectedDeliveryDate)
        : undefined,
      items,
      taxAmount: v.data.taxAmount || 0,
      discountAmount: v.data.discountAmount || 0,
      totalAmount,
      subtotal,
      balance: totalAmount,
      status: "ordered",
      notes: v.data.notes,
      createdBy: auth.auth!.userId,
    });
    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create order" },
      { status: 500 },
    );
  }
}