import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { ReceptionExpense } from "@/lib/models/ReceptionExpense";
import { jwtVerify } from "jose";

async function getUserInfo(request: NextRequest) {
  let userId = request.headers.get("x-user-id");
  let userRole = request.headers.get("x-user-role");
  let userName = request.headers.get("x-user-name");

  if (!userId || !userRole) {
    try {
      let token = request.headers.get("authorization")?.replace("Bearer ", "");
      if (!token) {
        token = request.cookies.get("accessToken")?.value;
      }

      if (token && process.env.JWT_SECRET) {
        const secret = new TextEncoder().encode(process.env.JWT_SECRET);
        const { payload } = await jwtVerify(token, secret);

        if (!userId) userId = payload.id as string;
        if (!userRole) userRole = payload.role as string;
        if (!userName) userName = payload.name as string;
      }
    } catch (error) {
      console.error("Error extracting user from token:", error);
    }
  }

  return { userId, userRole, userName };
}

export async function GET(request: NextRequest) {
  try {
    await dbConnect();

    const { userId, userRole } = await getUserInfo(request);

    if (!userId || !userRole) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    if (userRole !== "finance_manager" && userRole !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || "pending";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const category = searchParams.get("category");
    const staffId = searchParams.get("staffId");
    const limit = parseInt(searchParams.get("limit") || "50");
    const page = parseInt(searchParams.get("page") || "1");

    const query: any = {};

    if (status !== "all") {
      query.status = status;
    }

    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      query.date = { $gte: start, $lte: end };
    }

    if (category && category !== "all") {
      query.category = category;
    }

    if (staffId && staffId !== "all") {
      query.staff = staffId;
    }

    const skip = (page - 1) * limit;

    const [expenses, total, pendingExpenses, stats] = await Promise.all([
      ReceptionExpense.find(query)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit),
      ReceptionExpense.countDocuments(query),
      ReceptionExpense.find({ status: "pending" }),
      ReceptionExpense.aggregate([
        {
          $match: status !== "all" ? { status } : {},
        },
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
            totalAmount: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const summary = {
      pending: { count: 0, amount: 0 },
      approved: { count: 0, amount: 0 },
      rejected: { count: 0, amount: 0 },
    };

    stats.forEach((s: any) => {
      if (s._id === "pending") {
        summary.pending = { count: s.count, amount: s.totalAmount };
      } else if (s._id === "approved") {
        summary.approved = { count: s.count, amount: s.totalAmount };
      } else if (s._id === "rejected") {
        summary.rejected = { count: s.count, amount: s.totalAmount };
      }
    });

    return NextResponse.json({
      success: true,
      data: expenses.map((expense: any) => ({
        id: expense._id.toString(),
        expenseId: expense.expenseId,
        staff: expense.staff,
        staffName: expense.staffName,
        date: expense.date,
        category: expense.category,
        description: expense.description,
        amount: expense.amount,
        receiptNumber: expense.receiptNumber,
        status: expense.status,
        notes: expense.notes,
        approvedBy: expense.approvedBy,
        approvedByName: expense.approvedByName,
        approvedAt: expense.approvedAt,
        rejectedAt: expense.rejectedAt,
        rejectionReason: expense.rejectionReason,
        createdAt: expense.createdAt,
        updatedAt: expense.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: {
        ...summary,
        totalPendingCount: pendingExpenses.length,
        pendingAmount: pendingExpenses.reduce(
          (sum: number, e: any) => sum + e.amount,
          0,
        ),
      },
    });
  } catch (error) {
    console.error("Error fetching expenses for approval:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch expenses" },
      { status: 500 },
    );
  }
}