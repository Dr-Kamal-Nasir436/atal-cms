// app/api/pharmacy/medicines/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";
import mongoose from "mongoose";

function isObjectId(value?: string | null) {
  return value && mongoose.Types.ObjectId.isValid(value) ? value : undefined;
}

const medicineSchema = z.object({
  name: z.string().min(1),
  genericName: z.string().optional(),
  brandName: z.string().optional(),
  genericMedicine: z.string().optional(),
  dosageForm: z.string().optional(),
  baseUnit: z.string().optional(),
  form: z.string().min(1),
  dosage: z.string().optional(),
  strength: z.string().optional(),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  unit: z.string().default("tablet"),
  minimumStock: z.number().min(0).default(10),
  maximumStock: z.number().min(0).optional(),
  reorderLevel: z.number().min(0).default(20),
  reorderQuantity: z.number().min(1).default(100),
  purchasePrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  taxRate: z.number().min(0).max(100).default(0),
  discountAllowed: z.boolean().default(true),
  maxDiscountPercent: z.number().min(0).max(100).default(10),
  requiresPrescription: z.boolean().default(false),
  controlledSubstance: z.boolean().default(false),
  storageConditions: z.string().optional(),
  isActive: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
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
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const search = searchParams.get("search") || "";
    const form = searchParams.get("form");
    const isActive = searchParams.get("isActive");
    const lowStock = searchParams.get("lowStock") === "true";
    const expiringSoon = searchParams.get("expiringSoon") === "true";
    const requiresPrescription = searchParams.get("requiresPrescription");
    const controlledSubstance = searchParams.get("controlledSubstance");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$text = { $search: search };
    }

    if (form) {
      query.form = form;
    }

    if (isActive !== null && isActive !== undefined) {
      query.isActive = isActive === "true";
    }

    if (requiresPrescription !== null && requiresPrescription !== undefined) {
      query.requiresPrescription = requiresPrescription === "true";
    }

    if (controlledSubstance !== null && controlledSubstance !== undefined) {
      query.controlledSubstance = controlledSubstance === "true";
    }

    let medicinesQuery = Medicine.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit);

    // For low stock or expiring soon, we need to join with MedicineStock
    if (lowStock || expiringSoon) {
      // This will be handled by a separate endpoint or we can use aggregation
      // For now, return basic query
    }

    const medicines = await medicinesQuery;
    const total = await Medicine.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: medicines,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching medicines:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch medicines" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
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
    const body = await req.json();
    const validation = medicineSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    // Check barcode uniqueness if provided
    if (validation.data.barcode) {
      const existing = await Medicine.findOne({ barcode: validation.data.barcode });
      if (existing) {
        return NextResponse.json(
          { success: false, error: "Barcode already exists" },
          { status: 400 },
        );
      }
    }

    const medicine = await Medicine.create({
      ...validation.data,
      // Only accept real ObjectId references; dropdown codes such as "TAB"
      // must not be cast into reference fields.
      genericMedicine: isObjectId(validation.data.genericMedicine),
      dosageForm: isObjectId(validation.data.dosageForm),
      baseUnit: isObjectId(validation.data.baseUnit),
    });
    return NextResponse.json({ success: true, data: medicine }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating medicine:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create medicine" },
      { status: 500 },
    );
  }
}