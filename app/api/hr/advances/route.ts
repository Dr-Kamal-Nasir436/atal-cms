// app/api/hr/advances/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { SalaryAdvance } from "@/lib/models/SalaryAdvance";
import { User } from "@/lib/models/User";
import { requireHR } from "@/lib/hr/auth";
import { z } from "zod";

const createSchema = z.object({
  employee: z.string().min(1),
  amount: z.number().min(0.01),
  reason: z.string().optional(),
  date: z.string().optional(),
});

const actionSchema = z.object({
  id: z.string().min(1),
  action: z.enum(["approve", "reject"]),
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
    const query: any = {};
    if (status) query.status = status;
    const rows = await SalaryAdvance.find(query)
      .populate("employee", "name employeeId")
      .populate("approvedBy", "name")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load advances" },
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
      const adv = await SalaryAdvance.findById(v.data.id);
      if (!adv)
        return NextResponse.json(
          { success: false, error: "Advance not found" },
          { status: 404 },
        );
      if (adv.status !== "pending")
        return NextResponse.json(
          { success: false, error: "Advance already processed" },
          { status: 409 },
        );
      adv.status = v.data.action === "approve" ? "approved" : "rejected";
      (adv as any).approvedBy = auth.auth!.userId;
      (adv as any).approvedAt = new Date();
      await adv.save();
      return NextResponse.json({ success: true, data: adv });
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
    const emp = await User.findById(v.data.employee).select("name employeeId");
    if (!emp)
      return NextResponse.json(
        { success: false, error: "Employee not found" },
        { status: 404 },
      );
    const adv = await SalaryAdvance.create({
      employee: emp._id,
      employeeId: (emp as any).employeeId || emp._id.toString(),
      employeeName: emp.name,
      amount: v.data.amount,
      date: v.data.date ? new Date(v.data.date) : new Date(),
      reason: v.data.reason,
      requestedBy: auth.auth!.userId,
      status: "pending",
    });
    return NextResponse.json({ success: true, data: adv }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed" },
      { status: 500 },
    );
  }
}