// app/api/hr/employees/route.ts
// HR employee list + salary/commission configuration (stored on User).
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { User } from "@/lib/models/User";
import { requireHR } from "@/lib/hr/auth";
import { z } from "zod";

const salaryUpdateSchema = z.object({
  employeeId: z.string().min(1),
  employmentType: z
    .enum(["full_time", "part_time", "contract", "temporary"])
    .optional(),
  basicSalary: z.number().min(0).optional(),
  salaryType: z
    .enum(["fixed", "daily", "hourly", "commission", "fixed_plus_commission"])
    .optional(),
  hourlyRate: z.number().min(0).optional(),
  dailyRate: z.number().min(0).optional(),
  commissionPercent: z.number().min(0).max(100).optional(),
  allowances: z.number().min(0).optional(),
  contractStart: z.string().optional(),
  contractEnd: z.string().optional(),
  emergencyContact: z.string().optional(),
  emergencyPhone: z.string().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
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
    const search = searchParams.get("search") || "";
    const role = searchParams.get("role");
    const query: any = {
      role: role
        ? role
        : {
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
    };
    if (search) {
      const re = new RegExp(search, "i");
      query.$or = [{ name: re }, { email: re }, { employeeId: re }];
    }
    const employees = await User.find(query)
      .select(
        "name email role employeeId department designation phone active employmentType basicSalary salaryType hourlyRate dailyRate commissionPercent allowances contractStart contractEnd emergencyContact emergencyPhone joiningDate",
      )
      .sort({ name: 1 })
      .limit(300)
      .lean();
    return NextResponse.json({ success: true, data: employees });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load employees" },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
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
    const v = salaryUpdateSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: v.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }
    const { employeeId, contractStart, contractEnd, ...rest } = v.data;
    const update: any = { ...rest };
    if (contractStart) update.contractStart = new Date(contractStart);
    if (contractEnd) update.contractEnd = new Date(contractEnd);
    const emp = await User.findByIdAndUpdate(employeeId, update, {
      new: true,
    }).select("-password -refreshTokens");
    if (!emp)
      return NextResponse.json(
        { success: false, error: "Employee not found" },
        { status: 404 },
      );
    return NextResponse.json({ success: true, data: emp });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update employee" },
      { status: 500 },
    );
  }
}