// app/api/pharmacy/cashier/sessions/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { CashierSession } from "@/lib/models/CashierSession";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const closeSessionSchema = z.object({
  actualCash: z.number().min(0),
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
    !["admin", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          payload?.role === "pharmacist"
            ? "Forbidden. Cashier reconciliation is restricted for pharmacists."
            : "Unauthorized",
      },
      { status: payload?.role === "pharmacist" ? 403 : 401 },
    );
  }

  try {
    const { id } = await params;
    const session = await CashierSession.findById(id)
      .populate("cashier", "name")
      .populate("openedBy", "name")
      .populate("closedBy", "name");

    if (!session) {
      return NextResponse.json(
        { success: false, error: "Cashier session not found" },
        { status: 404 },
      );
    }

    // Get sales for this session
    const sales = await PharmacySale.find({ cashierSession: id })
      .populate("soldBy", "name")
      .sort({ saleDate: -1 });

    // Calculate summary
    const summary = {
      totalSales: session.totalSales,
      totalCashSales: session.totalCashSales,
      totalCardSales: session.totalCardSales,
      totalInsuranceSales: session.totalInsuranceSales,
      totalMobileSales: session.totalMobileSales,
      totalCreditSales: session.totalCreditSales,
      totalRefunds: session.totalRefunds,
      totalDiscounts: session.totalDiscounts,
      transactionCount: session.transactionCount,
      openingFloat: session.openingFloat,
      expectedCash: session.expectedCash,
      actualCash: session.actualCash,
      cashDifference: session.cashDifference,
      sales: sales.map((s) => ({
        saleId: s.saleId,
        invoiceNumber: s.invoiceNumber,
        customerName: s.customerName,
        totalAmount: s.totalAmount,
        amountPaid: s.amountPaid,
        paymentMethod: s.paymentMethod,
        saleDate: s.saleDate,
      })),
    };

    return NextResponse.json({ success: true, data: { ...session.toObject(), summary } });
  } catch (error: any) {
    console.error("Error fetching cashier session:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch cashier session" },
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
    !["admin", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          payload?.role === "pharmacist"
            ? "Forbidden. Cashier reconciliation is restricted for pharmacists."
            : "Unauthorized",
      },
      { status: payload?.role === "pharmacist" ? 403 : 401 },
    );
  }

  try {
    const { id } = await params;
    const body = await req.json();

    const session = await CashierSession.findById(id);
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Cashier session not found" },
        { status: 404 },
      );
    }

    // Check ownership (unless admin)
    if (payload.role !== "admin" && session.cashier.toString() !== payload.id) {
      return NextResponse.json(
        { success: false, error: "Not authorized to modify this session" },
        { status: 403 },
      );
    }

    // Handle closing session
    if (body.actualCash !== undefined) {
      const validation = closeSessionSchema.safeParse(body);
      if (!validation.success) {
        return NextResponse.json(
          { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
          { status: 400 },
        );
      }

      if (session.status !== "open") {
        return NextResponse.json(
          { success: false, error: "Session is already closed" },
          { status: 400 },
        );
      }

      // Verify no pending sales
      const pendingSales = await PharmacySale.find({
        cashierSession: id,
        status: { $in: ["pending"] },
      });

      if (pendingSales.length > 0) {
        return NextResponse.json(
          { success: false, error: "Cannot close session with pending sales" },
          { status: 400 },
        );
      }

      session.actualCash = validation.data.actualCash;
      session.cashDifference = session.actualCash - session.expectedCash;
      session.closedAt = new Date();
      session.closedBy = payload.id;
      session.status = "closed";
      session.notes = validation.data.notes
        ? (session.notes || "") + "\n" + validation.data.notes
        : session.notes;

      await session.save();

      return NextResponse.json({
        success: true,
        data: session,
        message: "Cashier session closed successfully",
      });
    }

    // Handle reconciliation (admin only)
    if (body.reconcile === true) {
      if (payload.role !== "admin") {
        return NextResponse.json(
          { success: false, error: "Only administrators can reconcile sessions" },
          { status: 403 },
        );
      }

      if (session.status !== "closed") {
        return NextResponse.json(
          { success: false, error: "Can only reconcile closed sessions" },
          { status: 400 },
        );
      }

      session.status = "reconciled";
      session.notes = body.notes
        ? (session.notes || "") + "\nReconciled: " + body.notes
        : (session.notes || "") + "\nReconciled by admin";

      await session.save();

      return NextResponse.json({
        success: true,
        data: session,
        message: "Cashier session reconciled successfully",
      });
    }

    // Handle cash transactions (expense, addition, withdrawal)
    if (body.action === "add_transaction") {
      if (session.status !== "open") {
        return NextResponse.json(
          { success: false, error: "Cannot add transactions to a closed session" },
          { status: 400 },
        );
      }
      if (!["expense", "addition", "withdrawal"].includes(body.type)) {
        return NextResponse.json({ success: false, error: "Invalid transaction type" }, { status: 400 });
      }
      if (!body.amount || body.amount <= 0 || !body.reason) {
        return NextResponse.json({ success: false, error: "Amount and reason required" }, { status: 400 });
      }
      session.cashTransactions.push({
        txnType: body.type,
        amount: body.amount,
        reason: body.reason,
        performedBy: new (await import("mongoose")).Types.ObjectId(payload.id),
        createdAt: new Date(),
      } as any);
      // Update expected cash based on transaction
      if (body.type === "addition") session.expectedCash += body.amount;
      else session.expectedCash = Math.max(0, session.expectedCash - body.amount);
      await session.save();
      return NextResponse.json({ success: true, data: session, message: "Transaction added" });
    }

    // Regular update (notes only for open sessions)
    if (body.notes !== undefined) {
      session.notes = body.notes;
      await session.save();
      return NextResponse.json({ success: true, data: session });
    }

    return NextResponse.json(
      { success: false, error: "Invalid update operation" },
      { status: 400 },
    );
  } catch (error: any) {
    console.error("Error updating cashier session:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update cashier session" },
      { status: 500 },
    );
  }
}