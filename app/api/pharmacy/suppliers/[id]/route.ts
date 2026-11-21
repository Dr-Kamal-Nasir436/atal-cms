// app/api/pharmacy/suppliers/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { Supplier } from "@/lib/models/Supplier";
import { PurchaseOrder } from "@/lib/models/PurchaseOrder";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const updateSupplierSchema = z.object({
  name: z.string().min(1).optional(),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  contactPerson: z.string().optional(),
  phone: z.string().min(1).optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  taxNumber: z.string().optional(),
  paymentTerms: z.number().min(0).optional(),
  creditLimit: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
  notes: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const supplier = await Supplier.findById(id);

    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    // Get purchase orders summary
    const purchaseOrders = await PurchaseOrder.find({ supplier: id })
      .sort({ orderDate: -1 })
      .limit(10);

    // Get stock from this supplier
    const stock = await MedicineStock.find({ supplier: id })
      .populate("medicine", "name form dosage")
      .sort({ receivedDate: -1 })
      .limit(20);

    return NextResponse.json({
      success: true,
      data: {
        ...supplier.toObject(),
        recentOrders: purchaseOrders,
        recentStock: stock,
      },
    });
  } catch (error: any) {
    console.error("Error fetching supplier:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch supplier" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const validation = updateSupplierSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const supplier = await Supplier.findByIdAndUpdate(
      id,
      validation.data,
      { new: true, runValidators: true },
    );

    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: supplier });
  } catch (error: any) {
    console.error("Error updating supplier:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update supplier" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (!payload || payload.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    // Check if supplier has purchase orders
    const orders = await PurchaseOrder.findOne({ supplier: id });
    if (orders) {
      return NextResponse.json(
        { success: false, error: "Cannot delete supplier with purchase orders" },
        { status: 400 },
      );
    }

    // Check if supplier has stock
    const stock = await MedicineStock.findOne({ supplier: id });
    if (stock) {
      return NextResponse.json(
        { success: false, error: "Cannot delete supplier with existing stock" },
        { status: 400 },
      );
    }

    const supplier = await Supplier.findByIdAndDelete(id);

    if (!supplier) {
      return NextResponse.json(
        { success: false, error: "Supplier not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, message: "Supplier deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting supplier:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete supplier" },
      { status: 500 },
    );
  }
}