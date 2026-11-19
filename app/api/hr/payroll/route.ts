// app/api/hr/payroll/route.ts
// Payroll generation + listing. Calculates salary per employee for a month.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { User } from "@/lib/models/User";
import { PayrollRun } from "@/lib/models/PayrollRun";
import { SalaryAdvance } from "@/lib/models/SalaryAdvance";
import { AttendanceRecord } from "@/lib/models/AttendanceRecord";
import { Payment } from "@/lib/models/Payment";
import { requireHR } from "@/lib/hr/auth";
import mongoose from "mongoose";

function periodBounds(period: string) {
  const [y, m] = period.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59, 999);
  return { start, end };
}

function workingDaysInMonth(year: number, month: number) {
  // count days excluding Fridays (weekly holiday)
  const days = new Date(year, month, 0).getDate();
  let count = 0;
  for (let d = 1; d <= days; d++) {
    const day = new Date(year, month - 1, d).getDay();
    if (day !== 5) count++; // 5 = Friday
  }
  return count;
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
    const status = searchParams.get("status");
    const query: any = {};
    if (status) query.status = status;
    const runs = await PayrollRun.find(query)
      .populate("processedBy", "name")
      .populate("approvedBy", "name")
      .populate("paidBy", "name")
      .sort({ period: -1, createdAt: -1 })
      .limit(50)
      .lean();
    return NextResponse.json({ success: true, data: runs });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load payroll" },
      { status: 500 },
    );
  }
}

// Generate a payroll run for a month. Idempotent per period.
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
    const period: string = (body.period || "").trim();
    if (!/^\d{4}-\d{2}$/.test(period)) {
      return NextResponse.json(
        { success: false, error: "period must be YYYY-MM" },
        { status: 400 },
      );
    }
    const { start, end } = periodBounds(period);
    const [y, m] = period.split("-").map(Number);
    const workingDays = workingDaysInMonth(y, m);

    const existing = await PayrollRun.findOne({ period });
    if (existing && existing.status !== "draft" && existing.status !== "review") {
      return NextResponse.json(
        {
          success: false,
          error: `Payroll for ${period} is already ${existing.status} (locked)`,
        },
        { status: 409 },
      );
    }
    if (existing) {
      return NextResponse.json({
        success: true,
        data: existing,
        idempotent: true,
        message: "Payroll already generated",
      });
    }

    // Load active employees (all users except admin placeholder). Employees are
    // users with a salary configured or non-patient staff roles.
    const employees = await User.find({
      active: true,
      role: {
        $in: [
          "doctor",
          "nurse",
          "receptionist",
          "pharmacist",
          "pharmacy_head",
          "lab_technician",
          "radiologist",
          "finance_manager",
          "staff",
          "admission",
        ],
      },
    }).lean();

    // Approved advances to recover this period (not yet recovered)
    const advances = await SalaryAdvance.find({
      status: "approved",
      recoveredInPeriod: { $ne: period },
    }).lean();
    const advanceByEmp = new Map<string, number>();
    for (const a of advances) {
      const k = a.employee.toString();
      advanceByEmp.set(k, (advanceByEmp.get(k) || 0) + (a.amount - a.recoveredAmount));
    }

    // Commission base per doctor: consultation revenue (Payment department
    // consultation collectedBy doctor) — computed from completed payments.
    const commissionBaseByEmp = new Map<string, number>();
    const commissionPayments = await Payment.aggregate([
      {
        $match: {
          status: "completed",
          paymentDate: { $gte: start, $lte: end },
          $or: [{ department: "consultation" }, { serviceType: "consultation" }],
        },
      },
      { $group: { _id: "$collectedBy", total: { $sum: "$netAmount" } } },
    ]);
    for (const row of commissionPayments) {
      if (row._id) commissionBaseByEmp.set(row._id.toString(), row.total);
    }

    // Attendance summary per employee for the period
    const attendance = await AttendanceRecord.find({
      date: { $gte: start, $lte: end },
    }).lean();
    const presentDaysByEmp = new Map<string, number>();
    for (const rec of attendance) {
      const k = rec.employeeId?.toString?.() || String(rec.employeeId);
      if (rec.status === "present") {
        presentDaysByEmp.set(k, (presentDaysByEmp.get(k) || 0) + 1);
      } else if (rec.status === "half_day") {
        presentDaysByEmp.set(k, (presentDaysByEmp.get(k) || 0) + 0.5);
      }
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const items: any[] = [];
      for (const emp of employees) {
        const empId = (emp._id as any).toString();
        const salaryType = emp.salaryType || "fixed";
        const basic = emp.basicSalary || 0;
        const allowances = emp.allowances || 0;
        const paidDays = presentDaysByEmp.get(empId) ?? workingDays;

        // Basic salary by type
        let earnedBasic = 0;
        if (salaryType === "fixed") {
          earnedBasic = basic;
        } else if (salaryType === "daily") {
          const rate = emp.dailyRate || basic / workingDays || 0;
          earnedBasic = rate * paidDays;
        } else if (salaryType === "hourly") {
          const rate = emp.hourlyRate || 0;
          // approximate 8h/day
          earnedBasic = rate * 8 * paidDays;
        } else if (salaryType === "commission") {
          earnedBasic = 0;
        } else if (salaryType === "fixed_plus_commission") {
          earnedBasic = basic;
        }

        // Attendance adjustment for fixed salary when absent
        let attendanceAdjustment = 0;
        if (salaryType === "fixed" || salaryType === "fixed_plus_commission") {
          const perDay = basic / workingDays;
          const absent = Math.max(0, workingDays - paidDays);
          attendanceAdjustment = -perDay * absent;
        }

        const commissionBase = commissionBaseByEmp.get(empId) || 0;
        const commissionPercent =
          salaryType === "commission" || salaryType === "fixed_plus_commission"
            ? emp.commissionPercent || 0
            : 0;
        const commission = (commissionBase * commissionPercent) / 100;

        const advancesDeduct = advanceByEmp.get(empId) || 0;

        const grossSalary =
          earnedBasic +
          attendanceAdjustment +
          allowances +
          commission;

        const totalDeductions = advancesDeduct;
        const netSalary = Math.max(0, grossSalary - totalDeductions);

        items.push({
          employee: emp._id,
          employeeId: emp.employeeId || empId,
          employeeName: emp.name,
          department: emp.department,
          designation: emp.designation,
          salaryType,
          basicSalary: Math.round(earnedBasic * 100) / 100,
          paidDays,
          workingDays,
          attendanceAdjustment: Math.round(attendanceAdjustment * 100) / 100,
          overtime: 0,
          allowances,
          bonus: 0,
          commission: Math.round(commission * 100) / 100,
          commissionBase,
          commissionPercent,
          advances: advancesDeduct,
          deductions: 0,
          grossSalary: Math.round(grossSalary * 100) / 100,
          totalDeductions: Math.round(totalDeductions * 100) / 100,
          netSalary: Math.round(netSalary * 100) / 100,
          paidAmount: 0,
          status: "pending" as const,
        });
      }

      const run = new PayrollRun({
        period,
        periodStart: start,
        periodEnd: end,
        status: "review",
        items,
        totalGross: items.reduce((s, i) => s + i.grossSalary, 0),
        totalAllowances: items.reduce((s, i) => s + i.allowances, 0),
        totalOvertime: 0,
        totalBonus: 0,
        totalCommission: items.reduce((s, i) => s + i.commission, 0),
        totalDeductions: items.reduce((s, i) => s + i.deductions, 0),
        totalAdvances: items.reduce((s, i) => s + i.advances, 0),
        totalNet: items.reduce((s, i) => s + i.netSalary, 0),
        totalPaid: 0,
        employeeCount: items.length,
        processedBy: auth.auth!.userId,
        notes: body.notes,
      });
      await run.save({ session });

      await session.commitTransaction();
      return NextResponse.json(
        {
          success: true,
          data: run,
          message: `Payroll generated for ${period} (${items.length} employees)`,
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
      { success: false, error: error.message || "Failed to generate payroll" },
      { status: 500 },
    );
  }
}