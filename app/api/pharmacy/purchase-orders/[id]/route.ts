// app/api/pharmacy/purchase-orders/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { PurchaseOrder } from "@/lib/models/PurchaseOrder";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { Supplier } from "@/lib/models/Supplier";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const receiveItemSchema = z.object({
  itemId: z.string().min(1),
  receivedQuantity: z.number().min(1),
  batchNumber: z.string().min(1),
  lotNumber: z.string().optional(),
  expiryDate: z.string().min(1),
  manufactureDate: z.string().optional(),
  unitCost: z.number().min(0),
  sellingPrice: z.number().min(0),
  location: z.string().optional(),
});

const receiveSchema = z.object({
  items: z.array(receiveItemSchema).min(1),
  receivedDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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
    const { id } = await params;
    const order = await PurchaseOrder.findById(id)
      .populate("supplier", "name contactPerson phone address")
      .populate("createdBy", "name")
      .populate("receivedBy", "name")
      .populate({
        path: "items.medicine",
        select: "name form dosage unit",
      });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error: any) {
    console.error("Error fetching purchase order:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch purchase order" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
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
    const { id } = await params;
    const body = await req.json();

    // Check if this is a receive operation (items carry an itemId)
    if (
      body.items &&
      Array.isArray(body.items) &&
      body.items.length > 0 &&
      body.items.every((i: any) => i.itemId)
    ) {
      const validation = receiveSchema.safeParse(body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
          { status: 400 },
        );
      }

      const order = await PurchaseOrder.findById(id);
      if (!order) {
        return NextResponse.json(
          { success: false, error: "Purchase order not found" },
          { status: 404 },
        );
      }

      if (order.status === "cancelled") {
        return NextResponse.json(
          { success: false, error: "Cannot receive cancelled order" },
          { status: 400 },
        );
      }

      if (order.status === "received") {
        return NextResponse.json(
          { success: false, error: "Order already fully received" },
          { status: 400 },
        );
      }

      const session = await mongoose.startSession();
      session.startTransaction();

      try {
        let allReceived = true;

        for (const receiveItem of validation.data.items) {
          const orderItem = order.items.id(receiveItem.itemId);
          if (!orderItem) {
            throw new Error(`Order item not found: ${receiveItem.itemId}`);
          }

          if (receiveItem.receivedQuantity > orderItem.quantity - orderItem.receivedQuantity) {
            throw new Error(`Received quantity exceeds ordered quantity for item ${orderItem.medicine}`);
          }

          // Create or update medicine stock
          const stock = new MedicineStock({
            medicine: orderItem.medicine,
            batchNumber: receiveItem.batchNumber,
            lotNumber: receiveItem.lotNumber,
            expiryDate: new Date(receiveItem.expiryDate),
            manufactureDate: receiveItem.manufactureDate ? new Date(receiveItem.manufactureDate) : undefined,
            quantity: receiveItem.receivedQuantity,
            unitCost: receiveItem.unitCost,
            sellingPrice: receiveItem.sellingPrice,
            supplier: order.supplier,
            purchaseOrder: order._id,
            location: receiveItem.location,
            receivedDate: validation.data.receivedDate ? new Date(validation.data.receivedDate) : new Date(),
            receivedBy: payload.id,
          });

          await stock.save({ session });

          // Create stock movement record
          const movement = new StockMovement({
            medicine: orderItem.medicine,
            medicineStock: stock._id,
            type: "purchase",
            quantity: receiveItem.receivedQuantity,
            previousQuantity: 0,
            newQuantity: receiveItem.receivedQuantity,
            unitCost: receiveItem.unitCost,
            sellingPrice: receiveItem.sellingPrice,
            referenceId: order.orderId,
            referenceType: "purchase_order",
            referenceModel: "PurchaseOrder",
            batchNumber: receiveItem.batchNumber,
            expiryDate: new Date(receiveItem.expiryDate),
            supplier: order.supplier,
            performedBy: payload.id,
            notes: `Purchase order ${order.orderId} - ${validation.data.notes || ""}`,
          });

          await movement.save({ session });

          // Update order item
          orderItem.receivedQuantity += receiveItem.receivedQuantity;
          if (orderItem.receivedQuantity < orderItem.quantity) {
            orderItem.status = "partial";
            allReceived = false;
          } else {
            orderItem.status = "received";
          }
        }

        // Update order status
        order.status = allReceived ? "received" : "partial";
        if (allReceived) {
          order.receivedDate = validation.data.receivedDate ? new Date(validation.data.receivedDate) : new Date();
          order.receivedBy = payload.id;
        }
        if (validation.data.notes) {
          order.notes = (order.notes || "") + "\n" + validation.data.notes;
        }

        await order.save({ session });
        await session.commitTransaction();

        // Populate and return updated order
        const updatedOrder = await PurchaseOrder.findById(id)
          .populate("supplier", "name contactPerson phone")
          .populate("createdBy", "name")
          .populate("receivedBy", "name")
          .populate({
            path: "items.medicine",
            select: "name form dosage",
          });

        return NextResponse.json({ success: true, data: updatedOrder });
      } catch (error: any) {
        await session.abortTransaction();
        throw error;
      } finally {
        await session.endSession();
      }
    }

    // Edit line items (create-style: medicine/quantity/unitCost, no itemId)
    if (body.items && Array.isArray(body.items)) {
      const editItemSchema = z.object({
        medicine: z.string().min(1),
        quantity: z.number().min(1),
        unitCost: z.number().min(0),
      });
      const parsed = z.array(editItemSchema).min(1).safeParse(body.items);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: parsed.error.flatten().fieldErrors },
          { status: 400 },
        );
      }

      const order = await PurchaseOrder.findById(id);
      if (!order) {
        return NextResponse.json(
          { success: false, error: "Purchase order not found" },
          { status: 404 },
        );
      }
      if (order.status === "received") {
        return NextResponse.json(
          { success: false, error: "Cannot edit items of a received order" },
          { status: 400 },
        );
      }

      for (const it of parsed.data) {
        const med = await Medicine.findById(it.medicine);
        if (!med) {
          return NextResponse.json(
            { success: false, error: `Medicine not found: ${it.medicine}` },
            { status: 404 },
          );
        }
      }

      order.items = parsed.data.map((it) => ({
        medicine: new mongoose.Types.ObjectId(it.medicine),
        quantity: it.quantity,
        unitCost: it.unitCost,
        totalCost: it.quantity * it.unitCost,
        receivedQuantity: 0,
        status: "pending" as const,
      }));
      order.subtotal = order.items.reduce((sum: number, i: { totalCost: number }) => sum + i.totalCost, 0);
      order.totalAmount =
        order.subtotal + (order.taxAmount || 0) - (order.discountAmount || 0);
      order.balance = order.totalAmount - (order.paidAmount || 0);
      if (body.notes !== undefined) order.notes = body.notes;
      if (body.expectedDeliveryDate) {
        order.expectedDeliveryDate = new Date(body.expectedDeliveryDate);
      }
      await order.save();

      const populated = await PurchaseOrder.findById(id)
        .populate("supplier", "name contactPerson phone")
        .populate({ path: "items.medicine", select: "name form dosage unit" });
      return NextResponse.json({ success: true, data: populated });
    }

    // Regular update (status, dates, etc.)
    const updateSchema = z.object({
      status: z.enum(["draft", "ordered", "partial", "received", "cancelled"]).optional(),
      expectedDeliveryDate: z.string().optional(),
      taxAmount: z.number().min(0).optional(),
      discountAmount: z.number().min(0).optional(),
      paidAmount: z.number().min(0).optional(),
      notes: z.string().optional(),
    });

    const validation = updateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const updateData: any = { ...validation.data };
    if (updateData.expectedDeliveryDate) {
      updateData.expectedDeliveryDate = new Date(updateData.expectedDeliveryDate);
    }

    // If marking as ordered, update status
    if (updateData.status === "ordered") {
      const order = await PurchaseOrder.findById(id);
      if (order && order.status === "draft") {
        // Order is now sent to supplier
      }
    }

    const order = await PurchaseOrder.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true },
    )
      .populate("supplier", "name contactPerson phone")
      .populate("createdBy", "name")
      .populate("receivedBy", "name")
      .populate({
        path: "items.medicine",
        select: "name form dosage",
      });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: order });
  } catch (error: any) {
    console.error("Error updating purchase order:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update purchase order" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const order = await PurchaseOrder.findById(id);

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Purchase order not found" },
        { status: 404 },
      );
    }

    if (order.status !== "draft" && order.status !== "cancelled") {
      return NextResponse.json(
        { success: false, error: "Can only delete draft or cancelled orders" },
        { status: 400 },
      );
    }

    await PurchaseOrder.findByIdAndDelete(id);
    return NextResponse.json({ success: true, message: "Purchase order deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting purchase order:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete purchase order" },
      { status: 500 },
    );
  }
}