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

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await dbConnect();

    const { userId, userRole, userName } = await getUserInfo(request);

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

    const { id } = await params;
    const body = await request.json();
    const { action, rejectionReason } = body;

    const expense = await ReceptionExpense.findById(id);

    if (!expense) {
      return NextResponse.json(
        { success: false, error: "Expense not found" },
        { status: 404 },
      );
    }

    if (expense.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          error: `Expense has already been ${expense.status}`,
        },
        { status: 400 },
      );
    }

    if (action === "approve") {
      expense.status = "approved";
      (expense.approvedBy as any) = userId;
      expense.approvedByName = userName || "Unknown";
      expense.approvedAt = new Date();
      await expense.save();
    } else if (action === "reject") {
      if (!rejectionReason || rejectionReason.trim() === "") {
        return NextResponse.json(
          { success: false, error: "Rejection reason is required" },
          { status: 400 },
        );
      }
      expense.status = "rejected";
      expense.rejectionReason = rejectionReason;
      expense.rejectedAt = new Date();
      await expense.save();
    } else {
      return NextResponse.json(
        { success: false, error: "Invalid action. Use 'approve' or 'reject'" },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `Expense ${action}d successfully`,
      data: {
        id: expense._id.toString(),
        expenseId: expense.expenseId,
        status: expense.status,
        approvedBy: expense.approvedBy,
        approvedByName: expense.approvedByName,
        approvedAt: expense.approvedAt,
        rejectedAt: expense.rejectedAt,
        rejectionReason: expense.rejectionReason,
      },
    });
  } catch (error) {
    console.error("Error updating expense:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update expense" },
      { status: 500 },
    );
  }
}