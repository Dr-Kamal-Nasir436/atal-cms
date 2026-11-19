// app/api/pharmacy/returns/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { SalesReturn } from "@/lib/models/SalesReturn";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const returnItemSchema = z.object({
  medicine: z.string().min(1),
  medicineStock: z.string().min(1),
  name: z.string().min(1),
  batchNumber: z.string().min(1),
  expiryDate: z.string().min(1),
  originalQuantity: z.number().min(1),
  returnQuantity: z.number().min(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).max(100).default(0),
  taxAmount: z.number().min(0).default(0),
  reason: z.enum(["damaged", "expired", "wrong_item", "patient_return", "over_dispensed", "other"]),
  condition: z.enum(["good", "damaged", "expired", "opened"]),
  restock: z.boolean().default(true),
});

const returnSchema = z.object({
  originalSale: z.string().min(1),
  returnType: z.enum(["full", "partial"]).default("partial"),
  items: z.array(returnItemSchema).min(1),
  refundMethod: z.enum(["cash", "card", "credit_note", "original"]).default("original"),
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  reason: z.string().min(1),
  notes: z.string().optional(),
});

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
    const validation = returnSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    // Verify original sale exists and is completed
    const originalSale = await PharmacySale.findById(validation.data.originalSale);
    if (!originalSale) {
      return NextResponse.json(
        { success: false, error: "Original sale not found" },
        { status: 404 },
      );
    }

    if (originalSale.status !== "completed") {
      return NextResponse.json(
        { success: false, error: "Can only return completed sales" },
        { status: 400 },
      );
    }

    // Check if return quantity doesn't exceed original
    for (const item of validation.data.items) {
      const originalItem = originalSale.items.find(
        (i) => i.medicine.toString() === item.medicine && i.batchNumber === item.batchNumber,
      );

      if (!originalItem) {
        return NextResponse.json(
          { success: false, error: `Item not found in original sale: ${item.name} (batch: ${item.batchNumber})` },
          { status: 400 },
        );
      }

      // Check if already returned
      const existingReturns = await SalesReturn.find({
        originalSale: originalSale._id,
        "items.medicine": item.medicine,
        "items.batchNumber": item.batchNumber,
      });

      let totalReturned = 0;
      for (const ret of existingReturns) {
        for (const retItem of ret.items) {
          if (retItem.medicine.toString() === item.medicine && retItem.batchNumber === item.batchNumber) {
            totalReturned += retItem.returnQuantity;
          }
        }
      }

      if (totalReturned + item.returnQuantity > originalItem.quantity) {
        return NextResponse.json(
          { success: false, error: `Return quantity exceeds original quantity for ${item.name} (batch: ${item.batchNumber})` },
          { status: 400 },
        );
      }
    }

    // Process return
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      let subtotal = 0;
      let totalDiscount = 0;
      let totalTax = 0;

      const processedItems = [];

      for (const item of validation.data.items) {
        const discountAmount = (item.unitPrice * item.returnQuantity * item.discount) / 100;
        const taxableAmount = item.unitPrice * item.returnQuantity - discountAmount;
        const totalRefund = taxableAmount + item.taxAmount;

        subtotal += item.unitPrice * item.returnQuantity;
        totalDiscount += discountAmount;
        totalTax += item.taxAmount;

        processedItems.push({
          medicine: item.medicine,
          medicineStock: item.medicineStock,
          name: item.name,
          batchNumber: item.batchNumber,
          expiryDate: new Date(item.expiryDate),
          originalQuantity: item.originalQuantity,
          returnQuantity: item.returnQuantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          discountAmount,
          taxAmount: item.taxAmount,
          totalRefund,
          reason: item.reason,
          condition: item.condition,
          restock: item.restock,
        });

        // If restocking, add back to inventory
        if (item.restock) {
          const stock = await MedicineStock.findById(item.medicineStock).session(session);
          if (stock) {
            stock.quantity += item.returnQuantity;
            stock.availableQuantity += item.returnQuantity;
            await stock.save({ session });

            // Create stock movement for return
            const movement = new StockMovement({
              medicine: item.medicine,
              medicineStock: stock._id,
              type: "return",
              quantity: item.returnQuantity,
              previousQuantity: stock.quantity - item.returnQuantity,
              newQuantity: stock.quantity,
              unitCost: stock.unitCost,
              sellingPrice: stock.sellingPrice,
              referenceId: "", // Will update after return created
              referenceType: "sales_return",
              referenceModel: "SalesReturn",
              batchNumber: stock.batchNumber,
              expiryDate: stock.expiryDate,
              customer: validation.data.customerName,
              performedBy: payload.id,
              notes: `Return from sale ${originalSale.saleId} - ${item.reason}`,
            });
            await movement.save({ session });
          }
        } else {
          // Mark as damaged/expired - create damaged stock record or just log
          const stock = await MedicineStock.findById(item.medicineStock).session(session);
          if (stock) {
            const movement = new StockMovement({
              medicine: item.medicine,
              medicineStock: stock._id,
              type: "damage",
              quantity: -item.returnQuantity,
              previousQuantity: stock.quantity,
              newQuantity: stock.quantity,
              unitCost: stock.unitCost,
              sellingPrice: stock.sellingPrice,
              referenceId: "",
              referenceType: "sales_return",
              referenceModel: "SalesReturn",
              batchNumber: stock.batchNumber,
              expiryDate: stock.expiryDate,
              customer: validation.data.customerName,
              performedBy: payload.id,
              notes: `Damaged return from sale ${originalSale.saleId} - ${item.reason}`,
            });
            await movement.save({ session });
          }
        }
      }

      const totalRefund = subtotal - totalDiscount + totalTax;

      const returnDoc = new SalesReturn({
        originalSale: originalSale._id,
        originalInvoiceNumber: originalSale.invoiceNumber,
        returnType: validation.data.returnType,
        items: processedItems,
        subtotal,
        discountAmount: totalDiscount,
        taxAmount: totalTax,
        totalRefund,
        refundMethod: validation.data.refundMethod,
        refundStatus: "pending",
        customerName: validation.data.customerName,
        customerPhone: validation.data.customerPhone,
        reason: validation.data.reason,
        notes: validation.data.notes,
        processedBy: payload.id,
      });

      await returnDoc.save({ session });

      // Update stock movements with return reference
      await StockMovement.updateMany(
        { referenceType: "sales_return", referenceId: "", performedBy: payload.id },
        { referenceId: returnDoc.returnId, referenceModel: "SalesReturn" },
        { session },
      );

      await session.commitTransaction();

      return NextResponse.json({
        success: true,
        data: returnDoc,
        message: "Return processed successfully",
      });
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    console.error("Error processing return:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process return" },
      { status: 500 },
    );
  }
}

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
    const refundStatus = searchParams.get("refundStatus");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$or = [
        { returnId: { $regex: search, $options: "i" } },
        { originalInvoiceNumber: { $regex: search, $options: "i" } },
        { customerName: { $regex: search, $options: "i" } },
        { customerPhone: { $regex: search, $options: "i" } },
      ];
    }

    if (refundStatus) {
      query.refundStatus = refundStatus;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const returns = await SalesReturn.find(query)
      .populate("originalSale", "saleId invoiceNumber")
      .populate("processedBy", "name")
      .populate("refundedBy", "name")
      .populate("authorizedBy", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await SalesReturn.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: returns,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching returns:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch returns" },
      { status: 500 },
    );
  }
}