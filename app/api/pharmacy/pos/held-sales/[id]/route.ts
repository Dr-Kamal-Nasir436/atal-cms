// app/api/pharmacy/pos/held-sales/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { HeldSale } from "@/lib/models/HeldSale";
import { getTokenPayload } from "@/lib/auth/jwt";

const pharmacyRoles = ["admin", "pharmacist", "pharmacy_head", "receptionist"];

// Retrieve (GET) or update (PATCH: retrieve/void) a held sale
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);
  if (!payload || !pharmacyRoles.includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await params;
    const held = await HeldSale.findById(id).populate("heldBy", "name").lean();
    if (!held) {
      return NextResponse.json({ success: false, error: "Held sale not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: held });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load held sale" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);
  if (!payload || !pharmacyRoles.includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id } = await params;
    const body = await req.json();
    const action = body.action as "retrieved" | "void";
    if (!["retrieved", "void"].includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
    }
    const held = await HeldSale.findById(id);
    if (!held) {
      return NextResponse.json({ success: false, error: "Held sale not found" }, { status: 404 });
    }
    held.status = action;
    await held.save();
    return NextResponse.json({ success: true, data: held, message: `Sale ${action}` });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update held sale" },
      { status: 500 },
    );
  }
}