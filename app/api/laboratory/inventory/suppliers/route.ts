// app/api/laboratory/inventory/suppliers/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Supplier } from "@/lib/models/Supplier";
import { requireLabInventory, requireLabPurchasing } from "@/lib/lab/inventory-auth";
import { z } from "zod";

const supplierSchema = z.object({
  name: z.string().min(1),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  contactPerson: z.string().optional(),
  phone: z.string().min(1),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  taxNumber: z.string().optional(),
  paymentTerms: z.number().min(0).default(30),
  creditLimit: z.number().min(0).default(0),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabInventory(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const query: any = { category: "laboratory" };
    if (search) {
      const re = new RegExp(search, "i");
      query.$or = [{ name: re }, { contactPerson: re }, { phone: re }];
    }
    const suppliers = await Supplier.find(query).sort({ name: 1 }).limit(200);
    return NextResponse.json({ success: true, data: suppliers });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load suppliers" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabPurchasing(req);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const body = await req.json();
    const v = supplierSchema.safeParse(body);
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
    const supplier = await Supplier.create({ ...v.data, category: "laboratory" });
    return NextResponse.json({ success: true, data: supplier }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create supplier" },
      { status: 500 },
    );
  }
}