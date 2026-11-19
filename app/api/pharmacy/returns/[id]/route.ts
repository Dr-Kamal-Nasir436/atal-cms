// app/api/pharmacy/returns/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { SalesReturn } from "@/lib/models/SalesReturn";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { CashierSession } from "@/lib/models/CashierSession";
import { Payment } from "@/lib/models/Payment";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const completeSchema = z.object({
  action: z.literal("complete"),
  notes: z.string().optional(),
});

const approveSchema = z.object({
  action: z.literal("approve"),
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
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const returnDoc = await SalesReturn.findById(id)
      .populate("originalSale", "saleId invoiceNumber")
      .populate("processedBy", "name")
      .populate("refundedBy", "name")
      .populate("authorizedBy", "name");
    if (!returnDoc) {
      return NextResponse.json({ success: false, error: "Return not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: returnDoc });
  } catch (error: any) {
    console.error("Error fetching return:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch return" },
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
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const returnDoc = await SalesReturn.findById(id);
    if (!returnDoc) {
      return NextResponse.json({ success: false, error: "Return not found" }, { status: 404 });
    }

    if (body.action === "approve") {
      // Only admin can approve
      if (payload.role !== "admin") {
        return NextResponse.json(
          { success: false, error: "Only administrators can approve returns" },
          { status: 403 },
        );
      }
      if (returnDoc.refundStatus !== "pending") {
        return NextResponse.json(
          { success: false, error: "Only pending returns can be approved" },
          { status: 400 },
        );
      }
      returnDoc.authorizedBy = new mongoose.Types.ObjectId(payload.id) as any;
      if (body.notes) returnDoc.notes = (returnDoc.notes || "") + "\nApproved: " + body.notes;
      await returnDoc.save();
      return NextResponse.json({ success: true, data: returnDoc, message: "Return approved" });
    }

    if (body.action === "complete") {
      if (returnDoc.refundStatus !== "pending") {
        return NextResponse.json(
          { success: false, error: "Return is not pending" },
          { status: 400 },
        );
      }

      const session = await mongoose.startSession();
      session.startTransaction();
      try {
        // Mark as completed
        returnDoc.refundStatus = "completed";
        returnDoc.refundedAt = new Date();
        returnDoc.refundedBy = new mongoose.Types.ObjectId(payload.id) as any;
        if (body.notes) returnDoc.notes = (returnDoc.notes || "") + "\nRefund: " + body.notes;
        await returnDoc.save({ session });

        // Update original sale status if fully returned
        const originalSale = await PharmacySale.findById(returnDoc.originalSale).session(session);
        if (originalSale) {
          const totalReturned = returnDoc.items.reduce((s: number, i: any) => s + i.returnQuantity, 0);
          const totalSold = originalSale.items.reduce((s: number, i: any) => s + i.quantity, 0);
          if (totalReturned >= totalSold) {
            originalSale.status = "refunded";
          }
          await originalSale.save({ session });
        }

        // Update cashier session refund totals
        if (originalSale?.cashierSession) {
          const cashier = await CashierSession.findById(originalSale.cashierSession).session(session);
          if (cashier) {
            cashier.totalRefunds += returnDoc.totalRefund;
            if (returnDoc.refundMethod === "cash") {
              cashier.expectedCash = Math.max(0, cashier.expectedCash - returnDoc.totalRefund);
            }
            await cashier.save({ session });
          }
        }

        // Create refund Payment record (negative amount)
        const payment = new Payment({
          patient: originalSale?.customer || undefined,
          paymentMethod: returnDoc.refundMethod === "original" ? "cash" : returnDoc.refundMethod,
          amount: -returnDoc.totalRefund,
          netAmount: -returnDoc.totalRefund,
          status: "completed",
          paymentDate: new Date(),
          collectedBy: payload.id,
          department: "pharmacy",
          serviceType: "medicine_refund",
          notes: `Refund ${returnDoc.returnId} for sale ${originalSale?.saleId || returnDoc.originalInvoiceNumber}`,
        });
        await payment.save({ session });

        await session.commitTransaction();
        return NextResponse.json({ success: true, data: returnDoc, message: "Refund completed" });
      } catch (error: any) {
        await session.abortTransaction();
        throw error;
      } finally {
        await session.endSession();
      }
    }

    return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
  } catch (error: any) {
    console.error("Error updating return:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update return" },
      { status: 500 },
    );
  }
}