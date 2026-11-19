// app/api/pharmacy/quick-stock/route.ts
// Ultra-fast pharmacy stock-in (purchase receiving) endpoint.
// - Atomic transaction
// - Multi-line items in a single purchase
// - Batch upsert with duplicate-batch detection
// - FEFO-friendly batch records
// - Stock movement ledger for every line
// - Idempotency protection against duplicate submissions
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { Supplier } from "@/lib/models/Supplier";
import { PurchaseOrder } from "@/lib/models/PurchaseOrder";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const quickStockItemSchema = z.object({
  medicine: z.string().min(1),
  quantity: z.number().int().min(1),
  batchNumber: z.string().trim().min(1),
  expiryDate: z.string().min(1),
  manufactureDate: z.string().optional(),
  unitCost: z.number().min(0),
  sellingPrice: z.number().min(0),
  location: z.string().optional(),
});

const quickStockSchema = z.object({
  supplier: z.string().min(1),
  invoiceNumber: z.string().trim().min(1),
  purchaseDate: z.string().optional(),
  discountAmount: z.number().min(0).default(0),
  paymentType: z.enum(["cash", "card", "credit", "bank_transfer"]).default("cash"),
  paidAmount: z.number().min(0).default(0),
  notes: z.string().optional(),
  // idempotencyKey lets the client safely retry without duplicating stock
  idempotencyKey: z.string().optional(),
  items: z.array(quickStockItemSchema).min(1),
});

function genReference(prefix: string) {
  const date = new Date();
  const y = date.getFullYear().toString().slice(-2);
  const m = (date.getMonth() + 1).toString().padStart(2, "0");
  const d = date.getDate().toString().padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${y}${m}${d}${rand}`;
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validation = quickStockSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    // Validate supplier
    const supplier = await Supplier.findById(data.supplier);
    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    const purchaseDate = data.purchaseDate ? new Date(data.purchaseDate) : new Date();

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Idempotency guard: a stock movement batch reference is the invoice +
      // idempotency key. If already processed, return the existing result.
      const receiptRef = data.idempotencyKey
        ? `QS-${data.idempotencyKey}`
        : `QS-${data.invoiceNumber}-${Date.now()}`;

      const existing = await StockMovement.findOne({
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
      const now = new Date();
      let totalCost = 0;

      for (const item of data.items) {
        const medicine = await Medicine.findById(item.medicine).session(session);
        if (!medicine) {
          throw new Error(`Medicine not found: ${item.medicine}`);
        }

        const expiryDate = new Date(item.expiryDate);
        if (isNaN(expiryDate.getTime())) {
          throw new Error(`Invalid expiry date for ${medicine.name}`);
        }
        if (expiryDate < now) {
          expiredWarnings.push(
            `${medicine.name} (batch ${item.batchNumber}) is already expired`,
          );
        }

        const lineCost = item.unitCost * item.quantity;
        totalCost += lineCost;

        // Upsert batch by (medicine, batchNumber) — the unique compound index.
        let stock = await MedicineStock.findOne({
          medicine: item.medicine,
          batchNumber: item.batchNumber,
        }).session(session);

        let previousQuantity = 0;
        if (stock) {
          duplicateBatches.push(`${medicine.name} (batch ${item.batchNumber})`);
          previousQuantity = stock.quantity;
          stock.quantity += item.quantity;
          stock.unitCost = item.unitCost;
          stock.sellingPrice = item.sellingPrice;
          stock.supplier = new mongoose.Types.ObjectId(data.supplier);
          stock.receivedDate = purchaseDate;
          stock.receivedBy = new mongoose.Types.ObjectId(payload.id);
          if (expiryDate < now) {
            stock.status = "expired";
          }
          await stock.save({ session });
        } else {
          stock = new MedicineStock({
            medicine: item.medicine,
            batchNumber: item.batchNumber,
            expiryDate,
            manufactureDate: item.manufactureDate
              ? new Date(item.manufactureDate)
              : undefined,
            quantity: item.quantity,
            reservedQuantity: 0,
            availableQuantity: item.quantity,
            unitCost: item.unitCost,
            sellingPrice: item.sellingPrice,
            supplier: data.supplier,
            location: item.location,
            status: expiryDate < now ? "expired" : "available",
            receivedDate: purchaseDate,
            receivedBy: payload.id,
          });
          await stock.save({ session });
        }

        // Ledger entry
        const movement = new StockMovement({
          medicine: item.medicine,
          medicineStock: stock._id,
          type: "purchase",
          quantity: item.quantity,
          previousQuantity,
          newQuantity: stock.quantity,
          unitCost: item.unitCost,
          sellingPrice: item.sellingPrice,
          referenceId: receiptRef,
          referenceType: "purchase_order",
          referenceModel: "QuickStockEntry",
          batchNumber: item.batchNumber,
          expiryDate,
          supplier: data.supplier,
          performedBy: payload.id,
          notes: `Quick stock in - Invoice ${data.invoiceNumber}`,
        });
        await movement.save({ session });

        lines.push({
          medicine: item.medicine,
          name: medicine.name,
          batchNumber: item.batchNumber,
          quantity: item.quantity,
          unitCost: item.unitCost,
          sellingPrice: item.sellingPrice,
          lineCost,
          previousQuantity,
          newQuantity: stock.quantity,
          duplicate: previousQuantity > 0,
        });
      }

      const subtotal = totalCost;
      const total = Math.max(0, subtotal - (data.discountAmount || 0));
      const paidAmount = Math.min(data.paidAmount || 0, total);
      const balance = Math.max(0, total - paidAmount);

      // Optionally create a received Purchase Order for the audit trail.
      const orderId = genReference("PO");
      const po = new PurchaseOrder({
        orderId,
        supplier: data.supplier,
        status: "received",
        orderDate: purchaseDate,
        receivedDate: new Date(),
        subtotal,
        discountAmount: data.discountAmount || 0,
        totalAmount: total,
        paidAmount,
        balance,
        paymentStatus: balance <= 0 ? "paid" : paidAmount > 0 ? "partial" : "unpaid",
        items: data.items.map((it) => ({
          medicine: it.medicine,
          quantity: it.quantity,
          unitCost: it.unitCost,
          totalCost: it.unitCost * it.quantity,
          receivedQuantity: it.quantity,
          status: "received" as const,
        })),
        notes: `Quick stock in - Invoice ${data.invoiceNumber}${
          data.notes ? ` - ${data.notes}` : ""
        } (payment: ${data.paymentType})`,
        createdBy: payload.id,
        receivedBy: payload.id,
      });
      await po.save({ session });

      // Update supplier balance (outstanding amount in AFN base)
      if (balance > 0) {
        await Supplier.findByIdAndUpdate(
          data.supplier,
          { $inc: { currentBalance: balance } },
          { session },
        );
      }

      await session.commitTransaction();

      return NextResponse.json(
        {
          success: true,
          message: "Stock entry saved successfully",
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
          paidAmount,
          balance,
          paymentType: data.paymentType,
          duplicateBatches,
          expiredWarnings,
          enteredBy: payload.id,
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
    console.error("Error in quick stock entry:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save stock entry" },
      { status: 500 },
    );
  }
}

// GET recent quick-stock style receipts (purchase movements) for history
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
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const movements = await StockMovement.find({ type: "purchase" })
      .populate("medicine", "name")
      .populate("supplier", "name")
      .populate("performedBy", "name")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return NextResponse.json({ success: true, data: movements });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load history" },
      { status: 500 },
    );
  }
}