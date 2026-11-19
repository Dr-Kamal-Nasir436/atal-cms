// app/api/laboratory/inventory/quick-stock/route.ts
// Ultra-fast lab stock-in. Atomic, multi-line, batch upsert, movements,
// duplicate batch detection, idempotency.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProduct } from "@/lib/models/LabProduct";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { Supplier } from "@/lib/models/Supplier";
import { LabPurchaseOrder } from "@/lib/models/LabPurchaseOrder";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import mongoose from "mongoose";
import { z } from "zod";

const itemSchema = z.object({
  product: z.string().min(1),
  quantity: z.number().positive(),
  batchNumber: z.string().trim().min(1),
  lotNumber: z.string().optional(),
  manufactureDate: z.string().optional(),
  expiryDate: z.string().min(1),
  unitCost: z.number().min(0),
  location: z.string().optional(),
  openDate: z.string().optional(),
  qcStatus: z
    .enum(["pending", "passed", "failed", "not_required"])
    .default("not_required"),
});

const quickStockSchema = z.object({
  supplier: z.string().min(1),
  invoiceNumber: z.string().trim().min(1),
  purchaseDate: z.string().optional(),
  discountAmount: z.number().min(0).default(0),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
  items: z.array(itemSchema).min(1),
});

function genRef(prefix: string) {
  const d = new Date();
  const y = d.getFullYear().toString().slice(-2);
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  const r = Math.floor(100 + Math.random() * 900);
  return `${prefix}${y}${m}${day}${r}`;
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabInventory(req, true);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const body = await req.json();
    const v = quickStockSchema.safeParse(body);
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
    const data = v.data;
    const supplier = await Supplier.findById(data.supplier);
    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }
    const purchaseDate = data.purchaseDate
      ? new Date(data.purchaseDate)
      : new Date();

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const receiptRef = data.idempotencyKey
        ? `LQS-${data.idempotencyKey}`
        : `LQS-${data.invoiceNumber}-${Date.now()}`;

      const existing = await LabStockMovement.findOne({
        referenceId: receiptRef,
        referenceType: "purchase_order",
      }).session(session);
      if (existing) {
        await session.abortTransaction();
        return NextResponse.json({
          success: true,
          idempotent: true,
          message: "Stock entry already processed",
          data: { receiptRef },
        });
      }

      const lines: any[] = [];
      const duplicateBatches: string[] = [];
      const expiredWarnings: string[] = [];
      let totalCost = 0;

      for (const item of data.items) {
        const product = await LabProduct.findById(item.product).session(session);
        if (!product) throw new Error(`Product not found: ${item.product}`);
        const expiryDate = new Date(item.expiryDate);
        if (isNaN(expiryDate.getTime())) {
          throw new Error(`Invalid expiry date for ${product.name}`);
        }
        if (expiryDate < new Date()) {
          expiredWarnings.push(
            `${product.name} (batch ${item.batchNumber}) is already expired`,
          );
        }
        const lineCost = item.unitCost * item.quantity;
        totalCost += lineCost;

        let batch = await LabProductBatch.findOne({
          product: item.product,
          batchNumber: item.batchNumber,
        }).session(session);

        let previousQuantity = 0;
        if (batch) {
          duplicateBatches.push(`${product.name} (batch ${item.batchNumber})`);
          previousQuantity = batch.quantity;
          batch.quantity += item.quantity;
          batch.originalQuantity += item.quantity;
          batch.unitCost = item.unitCost;
          batch.supplier = new mongoose.Types.ObjectId(data.supplier);
          batch.receivedDate = purchaseDate;
          batch.receivedBy = new mongoose.Types.ObjectId(auth.auth!.userId);
          batch.qcStatus = item.qcStatus;
          if (expiryDate < new Date()) batch.status = "expired";
          await batch.save({ session });
        } else {
          batch = new LabProductBatch({
            product: item.product,
            batchNumber: item.batchNumber,
            lotNumber: item.lotNumber,
            quantity: item.quantity,
            reservedQuantity: 0,
            availableQuantity: item.quantity,
            originalQuantity: item.quantity,
            unitCost: item.unitCost,
            manufactureDate: item.manufactureDate
              ? new Date(item.manufactureDate)
              : undefined,
            expiryDate,
            receivedDate: purchaseDate,
            receivedBy: auth.auth!.userId,
            supplier: data.supplier,
            location: item.location,
            openDate: item.openDate ? new Date(item.openDate) : undefined,
            qcStatus: item.qcStatus,
            status: expiryDate < new Date() ? "expired" : "available",
          });
          await batch.save({ session });
        }

        const movement = new LabStockMovement({
          product: item.product,
          batch: batch._id,
          type: "purchase",
          quantity: item.quantity,
          previousQuantity,
          newQuantity: batch.quantity,
          unitCost: item.unitCost,
          batchNumber: item.batchNumber,
          expiryDate,
          referenceId: receiptRef,
          referenceType: "purchase_order",
          referenceModel: "LabQuickStock",
          supplier: data.supplier,
          performedBy: auth.auth!.userId,
          notes: `Lab quick stock - Invoice ${data.invoiceNumber}`,
        });
        await movement.save({ session });

        lines.push({
          product: item.product,
          name: product.name,
          batchNumber: item.batchNumber,
          quantity: item.quantity,
          unitCost: item.unitCost,
          lineCost,
          previousQuantity,
          newQuantity: batch.quantity,
          duplicate: previousQuantity > 0,
        });
      }

      const subtotal = totalCost;
      const total = Math.max(0, subtotal - (data.discountAmount || 0));
      const orderId = genRef("LPO");
      const po = new LabPurchaseOrder({
        orderId,
        supplier: data.supplier,
        invoiceNumber: data.invoiceNumber,
        status: "received",
        orderDate: purchaseDate,
        receivedDate: new Date(),
        subtotal,
        discountAmount: data.discountAmount || 0,
        totalAmount: total,
        paidAmount: total,
        balance: 0,
        paymentStatus: "paid",
        items: data.items.map((it) => ({
          product: it.product,
          quantity: it.quantity,
          unitCost: it.unitCost,
          totalCost: it.unitCost * it.quantity,
          receivedQuantity: it.quantity,
          status: "received" as const,
        })),
        notes: `Lab quick stock - Invoice ${data.invoiceNumber}`,
        createdBy: auth.auth!.userId,
        receivedBy: auth.auth!.userId,
      });
      await po.save({ session });

      await session.commitTransaction();
      return NextResponse.json(
        {
          success: true,
          message: "Stock entry saved",
          data: {
            receiptRef,
            purchaseOrderId: orderId,
            invoiceNumber: data.invoiceNumber,
            supplier: supplier.name,
            purchaseDate,
            lines,
            subtotal,
            discountAmount: data.discountAmount || 0,
            total,
            duplicateBatches,
            expiredWarnings,
          },
        },
        { status: 201 },
      );
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save stock" },
      { status: 500 },
    );
  }
}