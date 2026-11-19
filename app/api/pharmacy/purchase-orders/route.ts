// app/api/pharmacy/purchase-orders/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { PurchaseOrder } from "@/lib/models/PurchaseOrder";
import { Supplier } from "@/lib/models/Supplier";
import { Medicine } from "@/lib/models/Medicine";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const purchaseOrderItemSchema = z.object({
  medicine: z.string().min(1),
  quantity: z.number().min(1),
  unitCost: z.number().min(0),
});

const purchaseOrderSchema = z.object({
  supplier: z.string().min(1),
  expectedDeliveryDate: z.string().optional(),
  items: z.array(purchaseOrderItemSchema).min(1),
  taxAmount: z.number().min(0).default(0),
  discountAmount: z.number().min(0).default(0),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const supplier = searchParams.get("supplier");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$or = [
        { orderId: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    if (status) {
      query.status = status;
    }

    if (supplier) {
      query.supplier = supplier;
    }

    const orders = await PurchaseOrder.find(query)
      .populate("supplier", "name contactPerson phone")
      .populate("createdBy", "name")
      .populate("receivedBy", "name")
      .populate({
        path: "items.medicine",
        select: "name form dosage",
      })
      .sort({ orderDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await PurchaseOrder.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: orders,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching purchase orders:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch purchase orders" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validation = purchaseOrderSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    // Verify supplier exists
    const supplier = await Supplier.findById(validation.data.supplier);
    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    // Verify medicines exist
    for (const item of validation.data.items) {
      const medicine = await Medicine.findById(item.medicine);
      if (!medicine) {
        return NextResponse.json(
          { success: false, error: `Medicine not found: ${item.medicine}` },
          { status: 404 },
        );
      }
    }

    // Calculate totals
    const items = validation.data.items.map((item) => ({
      ...item,
      totalCost: item.quantity * item.unitCost,
      receivedQuantity: 0,
      status: "pending" as const,
    }));

    const subtotal = items.reduce((sum, item) => sum + item.totalCost, 0);
    const totalAmount = subtotal + (validation.data.taxAmount || 0) - (validation.data.discountAmount || 0);

    const order = await PurchaseOrder.create({
      supplier: validation.data.supplier,
      expectedDeliveryDate: validation.data.expectedDeliveryDate
        ? new Date(validation.data.expectedDeliveryDate)
        : undefined,
      items,
      taxAmount: validation.data.taxAmount || 0,
      discountAmount: validation.data.discountAmount || 0,
      totalAmount,
      subtotal,
      balance: totalAmount,
      notes: validation.data.notes,
      createdBy: payload.id,
    });

    return NextResponse.json({ success: true, data: order }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating purchase order:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create purchase order" },
      { status: 500 },
    );
  }
}