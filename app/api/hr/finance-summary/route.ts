// app/api/hr/finance-summary/route.ts
// Unified clinic finance summary. Revenue is derived ONLY from Payment
// (single source of truth, tagged by department) to avoid double counting.
// Expenses come from ClinicExpense (paid) + Expense (salaries paid).
// Salary liabilities = approved-but-unpaid payroll runs.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Payment } from "@/lib/models/Payment";
import { ClinicExpense } from "@/lib/models/ClinicExpense";
import { Expense } from "@/lib/models/Expense";
import { PayrollRun } from "@/lib/models/PayrollRun";
import { Patient } from "@/lib/models/Patient";
import { requireHR } from "@/lib/hr/auth";

function bounds(period: string) {
  const now = new Date();
  let start: Date;
  let end: Date;
  switch (period) {
    case "today":
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      break;
    case "week":
      start = new Date(now);
      start.setDate(now.getDate() - 7);
      start.setHours(0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      break;
    case "year":
      start = new Date(now.getFullYear(), 0, 1);
      end = new Date(now.getFullYear() + 1, 0, 1);
      break;
    case "month":
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  }
  return { start, end };
}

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
    const period = searchParams.get("period") || "month";
    const { start, end } = bounds(period);

    // Revenue by department (single source: Payment)
    const revByDept = await Payment.aggregate([
      {
        $match: {
          status: "completed",
          paymentDate: { $gte: start, $lt: end },
        },
      },
      {
        $group: {
          _id: { $ifNull: ["$department", "other"] },
          total: { $sum: "$netAmount" },
          count: { $sum: 1 },
        },
      },
    ]);

    const revenueMap: Record<string, number> = {
      consultation: 0,
      pharmacy: 0,
      laboratory: 0,
      radiology: 0,
      other: 0,
    };
    let totalRevenue = 0;
    for (const r of revByDept) {
      const dept = r._id || "other";
      revenueMap[dept] = (revenueMap[dept] || 0) + r.total;
      totalRevenue += r.total;
    }

    // Expenses: paid ClinicExpense + Expense (salaries etc.)
    const [clinicExpAgg, salaryExpAgg] = await Promise.all([
      ClinicExpense.aggregate([
        { $match: { status: "paid", date: { $gte: start, $lt: end } } },
        {
          $group: {
            _id: "$category",
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      Expense.aggregate([
        {
          $match: {
            status: "paid",
            date: { $gte: start, $lt: end },
          },
        },
        {
          $group: {
            _id: "$category",
            total: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const expenseByCategory: Record<string, number> = {};
    let totalExpenses = 0;
    for (const e of [...clinicExpAgg, ...salaryExpAgg]) {
      const cat = e._id || "other";
      expenseByCategory[cat] = (expenseByCategory[cat] || 0) + e.total;
      totalExpenses += e.total;
    }

    // Salary liabilities: approved (not yet paid) payroll runs
    const liabilityRuns = await PayrollRun.find({
      status: "approved",
    }).select("period totalNet employeeCount");
    const salaryLiabilities = liabilityRuns.reduce(
      (s, r) => s + (r.totalNet || 0),
      0,
    );

    // Pending expenses (approved but not paid)
    const pendingExpenses = await ClinicExpense.aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
    ]);

    // Outstanding patient balances (unpaid portion across billings)
    const outstandingAgg = await Payment.aggregate([
      { $match: { status: { $in: ["pending", "partially_paid"] } } },
      {
        $group: {
          _id: null,
          total: { $sum: { $subtract: ["$amount", "$netAmount"] } },
        },
      },
    ]);

    const netProfit = totalRevenue - totalExpenses;

    return NextResponse.json({
      success: true,
      data: {
        period,
        range: { start, end },
        revenue: {
          total: totalRevenue,
          byDepartment: revenueMap,
        },
        expenses: {
          total: totalExpenses,
          byCategory: expenseByCategory,
        },
        salaryLiabilities,
        liabilityRuns: liabilityRuns.map((r) => ({
          period: r.period,
          totalNet: r.totalNet,
          employeeCount: r.employeeCount,
        })),
        pendingExpenses: pendingExpenses[0]?.total || 0,
        pendingExpensesCount: pendingExpenses[0]?.count || 0,
        outstandingPatientBalance: outstandingAgg[0]?.total || 0,
        netProfit,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to build summary" },
      { status: 500 },
    );
  }
}