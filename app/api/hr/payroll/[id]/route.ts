// app/api/hr/payroll/[id]/route.ts
// Approve, pay (idempotent), cancel, or update line items during review.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { PayrollRun } from "@/lib/models/PayrollRun";
import { SalaryAdvance } from "@/lib/models/SalaryAdvance";
import { Expense } from "@/lib/models/Expense";
import { requireHR } from "@/lib/hr/auth";
import { z } from "zod";
import mongoose from "mongoose";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const auth = await requireHR(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { id } = await params;
    const run = await PayrollRun.findById(id)
      .populate("processedBy", "name")
      .populate("approvedBy", "name")
      .populate("paidBy", "name")
      .lean();
    if (!run)
      return NextResponse.json(
        { success: false, error: "Payroll run not found" },
        { status: 404 },
      );
    return NextResponse.json({ success: true, data: run });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load run" },
      { status: 500 },
    );
  }
}

const updateSchema = z.object({
  action: z.enum(["update_item", "approve", "pay", "cancel"]),
  employee: z.string().optional(),
  overtime: z.number().min(0).optional(),
  bonus: z.number().min(0).optional(),
  deductions: z.number().min(0).optional(),
  paymentMethod: z.string().optional(),
  paymentRef: z.string().optional(),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

function recompute(item: any) {
  const gross =
    item.basicSalary +
    item.attendanceAdjustment +
    item.allowances +
    item.overtime +
    item.bonus +
    item.commission;
  const totalDeductions = (item.deductions || 0) + (item.advances || 0);
  item.grossSalary = Math.round(gross * 100) / 100;
  item.totalDeductions = Math.round(totalDeductions * 100) / 100;
  item.netSalary = Math.max(0, Math.round((gross - totalDeductions) * 100) / 100);
}

function recalcTotals(run: any) {
  run.totalGross = run.items.reduce((s: number, i: any) => s + i.grossSalary, 0);
  run.totalOvertime = run.items.reduce((s: number, i: any) => s + (i.overtime || 0), 0);
  run.totalBonus = run.items.reduce((s: number, i: any) => s + (i.bonus || 0), 0);
  run.totalCommission = run.items.reduce((s: number, i: any) => s + (i.commission || 0), 0);
  run.totalDeductions = run.items.reduce((s: number, i: any) => s + (i.deductions || 0), 0);
  run.totalAdvances = run.items.reduce((s: number, i: any) => s + (i.advances || 0), 0);
  run.totalNet = run.items.reduce((s: number, i: any) => s + i.netSalary, 0);
  run.totalPaid = run.items.reduce((s: number, i: any) => s + (i.paidAmount || 0), 0);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const auth = await requireHR(req, true);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { id } = await params;
    const body = await req.json();
    const v = updateSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { success: false, error: "Invalid request" },
        { status: 400 },
      );
    }
    const run = await PayrollRun.findById(id);
    if (!run) {
      return NextResponse.json(
        { success: false, error: "Payroll run not found" },
        { status: 404 },
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      if (v.data.action === "update_item") {
        if (run.status !== "review" && run.status !== "draft") {
          throw new Error("Items can only be edited during review");
        }
        const item = run.items.find(
          (i: any) => i.employee.toString() === v.data.employee,
        );
        if (!item) throw new Error("Employee not in this run");
        if (v.data.overtime !== undefined)
          (item as any).overtime = v.data.overtime;
        if (v.data.bonus !== undefined) (item as any).bonus = v.data.bonus;
        if (v.data.deductions !== undefined)
          (item as any).deductions = v.data.deductions;
        recompute(item);
        recalcTotals(run);
        run.status = "review";
        await run.save({ session });
      } else if (v.data.action === "approve") {
        if (run.status !== "review" && run.status !== "draft") {
          throw new Error("Only review/draft payroll can be approved");
        }
        recalcTotals(run);
        run.status = "approved";
        (run as any).approvedBy = auth.auth!.userId;
        (run as any).approvedAt = new Date();
        await run.save({ session });
      } else if (v.data.action === "cancel") {
        if (run.status === "paid") throw new Error("Cannot cancel a paid run");
        run.status = "cancelled";
        run.notes = `${run.notes || ""} [cancelled]`.trim();
        await run.save({ session });
      } else if (v.data.action === "pay") {
        if (run.status !== "approved") {
          throw new Error("Payroll must be approved before payment");
        }
        // Idempotency: if already paid, return as-is
        if (run.status === "paid" || (run as any).idempotencyKey === v.data.idempotencyKey) {
          await session.abortTransaction();
          return NextResponse.json({
            success: true,
            idempotent: true,
            data: run,
            message: "Already paid",
          });
        }
        const paySession = run.items.map((i: any) => {
          i.paidAmount = i.netSalary;
          i.status = "paid";
          (i as any).paidAt = new Date();
          (i as any).paidBy = auth.auth!.userId;
          (i as any).paymentMethod = v.data.paymentMethod || "bank_transfer";
          (i as any).paymentRef = v.data.paymentRef || run.period;
          (i as any).payslipNumber = `PS-${run.period}-${i.employeeId}`;
          return i;
        });
        run.items = paySession as any;
        run.status = "paid";
        (run as any).paidBy = auth.auth!.userId;
        (run as any).paidAt = new Date();
        (run as any).idempotencyKey = v.data.idempotencyKey || `PAY-${run._id}`;
        recalcTotals(run);

        // Mark advances as recovered
        await SalaryAdvance.updateMany(
          {
            status: "approved",
            recoveredInPeriod: { $ne: run.period },
            employee: { $in: run.items.map((i: any) => i.employee) },
          },
          {
            $set: { status: "recovered", recoveredInPeriod: run.period },
          },
          { session },
        );

        // Record salary payment as an Expense (category salaries) so finance
        // reflects the cash outflow once (liability -> payment).
        await Expense.create(
          [
            {
              date: new Date(),
              amount: run.totalNet,
              category: "Salaries",
              description: `Payroll ${run.period} - ${run.employeeCount} employees`,
              recordedBy: auth.auth!.userId,
              status: "paid",
              paymentMethod: (v.data.paymentMethod as any) || "bank_transfer",
              notes: `Payroll run ${run._id}`,
            },
          ],
          { session },
        );

        await run.save({ session });
      }

      await session.commitTransaction();
      return NextResponse.json({
        success: true,
        data: run,
        message: `Payroll ${v.data.action} done`,
      });
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Payroll action failed" },
      { status: 500 },
    );
  }
}