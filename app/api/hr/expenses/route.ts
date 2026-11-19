// app/api/hr/expenses/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { ClinicExpense } from "@/lib/models/ClinicExpense";
import { requireHR } from "@/lib/hr/auth";
import { z } from "zod";

const createSchema = z.object({
  category: z.enum([
    "rent",
    "electricity",
    "water",
    "internet",
    "telephone",
    "salaries",
    "medical_supplies",
    "pharmacy_purchases",
    "laboratory_supplies",
    "equipment",
    "maintenance",
    "cleaning",
    "transportation",
    "marketing",
    "other",
  ]),
  amount: z.number().min(0),
  date: z.string().optional(),
  paymentMethod: z.enum(["cash", "card", "bank_transfer", "credit"]).default("cash"),
  recipient: z.string().optional(),
  description: z.string().min(1),
  invoiceNumber: z.string().optional(),
  isRecurring: z.boolean().default(false),
  recurringDay: z.number().min(1).max(31).optional(),
});

const actionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve", "reject", "pay", "cancel"]),
  rejectionReason: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await dbConnect();
  const auth = await requireHR(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");
    const category = searchParams.get("category");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const query: any = {};
    if (status) query.status = status;
    if (category) query.category = category;
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    const rows = await ClinicExpense.find(query)
      .populate("createdBy", "name")
      .populate("approvedBy", "name")
      .populate("paidBy", "name")
      .sort({ date: -1 })
      .limit(300)
      .lean();
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load expenses" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const auth = await requireHR(req, true);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const body = await req.json();

    if (body.action) {
      const v = actionSchema.safeParse(body);
      if (!v.success)
        return NextResponse.json(
          { success: false, error: "Invalid request" },
          { status: 400 },
        );
      const exp = await ClinicExpense.findById(v.data.id);
      if (!exp)
        return NextResponse.json(
          { success: false, error: "Expense not found" },
          { status: 404 },
        );
      if (v.data.action === "approve") {
        if (exp.status !== "pending")
          return NextResponse.json(
            { success: false, error: "Only pending expenses can be approved" },
            { status: 409 },
          );
        exp.status = "approved";
        (exp as any).approvedBy = auth.auth!.userId;
        (exp as any).approvedAt = new Date();
      } else if (v.data.action === "reject") {
        exp.status = "rejected";
        (exp as any).rejectionReason = v.data.rejectionReason || "Rejected";
        (exp as any).approvedBy = auth.auth!.userId;
        (exp as any).approvedAt = new Date();
      } else if (v.data.action === "pay") {
        if (exp.status !== "approved")
          return NextResponse.json(
            { success: false, error: "Only approved expenses can be paid" },
            { status: 409 },
          );
        exp.status = "paid";
        (exp as any).paidBy = auth.auth!.userId;
        (exp as any).paidAt = new Date();
      } else if (v.data.action === "cancel") {
        if (exp.status === "paid")
          return NextResponse.json(
            { success: false, error: "Cannot cancel a paid expense" },
            { status: 409 },
          );
        exp.status = "rejected";
        (exp as any).rejectionReason = "Cancelled";
      }
      await exp.save();
      return NextResponse.json({ success: true, data: exp });
    }

    const v = createSchema.safeParse(body);
    if (!v.success)
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: v.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    const exp = await ClinicExpense.create({
      ...v.data,
      date: v.data.date ? new Date(v.data.date) : new Date(),
      createdBy: auth.auth!.userId,
      status: "pending",
    });
    return NextResponse.json({ success: true, data: exp }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed" },
      { status: 500 },
    );
  }
}