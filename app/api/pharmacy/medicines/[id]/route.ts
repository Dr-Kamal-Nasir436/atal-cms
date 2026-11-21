// app/api/pharmacy/medicines/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";
import mongoose from "mongoose";

const updateMedicineSchema = z.object({
  name: z.string().min(1).optional(),
  genericName: z.string().optional(),
  brandName: z.string().optional(),
  genericMedicine: z.string().optional(),
  dosageForm: z.string().optional(),
  baseUnit: z.string().optional(),
  form: z.string().min(1).optional(),
  dosage: z.string().min(1).optional(),
  strength: z.string().optional(),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  unit: z.string().optional(),
  minimumStock: z.number().min(0).optional(),
  maximumStock: z.number().min(0).optional(),
  reorderLevel: z.number().min(0).optional(),
  reorderQuantity: z.number().min(1).optional(),
  purchasePrice: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  taxRate: z.number().min(0).max(100).optional(),
  discountAllowed: z.boolean().optional(),
  maxDiscountPercent: z.number().min(0).max(100).optional(),
  requiresPrescription: z.boolean().optional(),
  controlledSubstance: z.boolean().optional(),
  storageConditions: z.string().optional(),
  isActive: z.boolean().optional(),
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
      payload.role === "pharmacy_head" ||
      payload.role === "doctor"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const medicine = await Medicine.findById(id);

    if (!medicine) {
      return NextResponse.json(
        { success: false, error: "Medicine not found" },
        { status: 404 },
      );
    }

    // Get stock information
    const stock = await MedicineStock.find({ medicine: id })
      .populate("supplier", "name")
      .sort({ expiryDate: 1 });

    const totalQuantity = stock.reduce((sum, s) => sum + s.quantity, 0);
    const availableQuantity = stock.reduce((sum, s) => sum + s.availableQuantity, 0);
    const totalValue = stock.reduce((sum, s) => sum + s.quantity * s.unitCost, 0);

    return NextResponse.json({
      success: true,
      data: {
        ...medicine.toObject(),
        stockSummary: {
          totalQuantity,
          availableQuantity,
          totalValue,
          batchCount: stock.length,
          batches: stock,
        },
      },
    });
  } catch (error: any) {
    console.error("Error fetching medicine:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch medicine" },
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
    const validation = updateMedicineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    // Check barcode uniqueness if provided
    if (validation.data.barcode) {
      const existing = await Medicine.findOne({
        barcode: validation.data.barcode,
        _id: { $ne: id },
      });
      if (existing) {
        return NextResponse.json(
          { success: false, error: "Barcode already exists" },
          { status: 400 },
        );
      }
    }

    const updateData: any = { ...validation.data };
    // Only accept real ObjectId references or clear the field. Dropdown codes
    // such as "TAB" must never be cast into ObjectId fields.
    for (const field of ["genericMedicine", "dosageForm", "baseUnit"] as const) {
      if (field in updateData) {
        updateData[field] =
          updateData[field] && mongoose.Types.ObjectId.isValid(updateData[field])
            ? updateData[field]
            : null;
      }
    }

    const medicine = await Medicine.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true },
    );

    if (!medicine) {
      return NextResponse.json(
        { success: false, error: "Medicine not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: medicine });
  } catch (error: any) {
    console.error("Error updating medicine:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update medicine" },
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

    // Check if medicine has stock
    const stock = await MedicineStock.findOne({ medicine: id });
    if (stock) {
      return NextResponse.json(
        { success: false, error: "Cannot delete medicine with existing stock" },
        { status: 400 },
      );
    }

    // Check if medicine is referenced in sales
    const { PharmacySale } = await import("@/lib/models/PharmacySale");
    const sale = await PharmacySale.findOne({ "items.medicine": id });
    if (sale) {
      return NextResponse.json(
        { success: false, error: "Cannot delete medicine referenced in sales" },
        { status: 400 },
      );
    }

    // Check if medicine is referenced in prescriptions
    const { Prescription } = await import("@/lib/models/Prescription");
    const prescription = await Prescription.findOne({ "medications.medicine": id });
    if (prescription) {
      return NextResponse.json(
        { success: false, error: "Cannot delete medicine referenced in prescriptions" },
        { status: 400 },
      );
    }

    const medicine = await Medicine.findByIdAndDelete(id);

    if (!medicine) {
      return NextResponse.json(
        { success: false, error: "Medicine not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, message: "Medicine deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting medicine:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete medicine" },
      { status: 500 },
    );
  }
}