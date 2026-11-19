// app/api/pharmacy/pos/held-sales/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { HeldSale } from "@/lib/models/HeldSale";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const itemSchema = z.object({
  medicine: z.string().min(1),
  medicineStock: z.string().min(1),
  name: z.string().min(1),
  batchNumber: z.string().min(1),
  expiryDate: z.string().min(1),
  quantity: z.number().min(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).default(0),
});

const holdSchema = z.object({
  cart: z.array(itemSchema).min(1),
  customerName: z.string().default("Walk-in Customer"),
  customerPhone: z.string().default(""),
  customerEmail: z.string().optional(),
  customer: z.string().optional(),
  totals: z.object({
    subtotal: z.number().default(0),
    discountAmount: z.number().default(0),
    taxAmount: z.number().default(0),
    total: z.number().default(0),
  }),
  notes: z.string().optional(),
  cashierSession: z.string().optional(),
});

const pharmacyRoles = ["admin", "pharmacist", "pharmacy_head", "receptionist"];

// List held sales (default: caller's active holds)
export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);
  if (!payload || !pharmacyRoles.includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const mine = searchParams.get("mine") !== "false";
    const status = searchParams.get("status") || "held";
    const query: any = { status };
    if (mine) query.heldBy = payload.id;
    const sales = await HeldSale.find(query)
      .populate("heldBy", "name")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return NextResponse.json({ success: true, data: sales });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load held sales" },
      { status: 500 },
    );
  }
}

// Hold a sale
export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);
  if (!payload || !pharmacyRoles.includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const v = holdSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: v.error.flatten().fieldErrors },
        { status: 400 },
      );
    }
    const held = new HeldSale({
      ...v.data,
      cart: v.data.cart.map((c) => ({ ...c, expiryDate: new Date(c.expiryDate) })),
      heldBy: payload.id,
      status: "held",
    });
    await held.save();
    return NextResponse.json(
      { success: true, data: held, message: "Sale placed on hold" },
      { status: 201 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to hold sale" },
      { status: 500 },
    );
  }
}