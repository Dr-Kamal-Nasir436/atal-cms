// app/api/laboratory/inventory/products/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProduct } from "@/lib/models/LabProduct";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import { z } from "zod";

const productSchema = z.object({
  name: z.string().min(1),
  genericName: z.string().optional(),
  productCode: z.string().optional(),
  barcode: z.string().optional(),
  category: z.enum([
    "reagent",
    "test_kit",
    "blood_collection_tube",
    "syringe_needle",
    "gloves_ppe",
    "chemical",
    "microscope_slide",
    "sample_collection",
    "disinfectant",
    "consumable",
    "equipment_accessory",
    "other",
  ]),
  manufacturer: z.string().optional(),
  supplier: z.string().optional(),
  unit: z.string().default("unit"),
  purchasePrice: z.number().min(0).default(0),
  unitCost: z.number().min(0).default(0),
  sellingPrice: z.number().min(0).optional(),
  minimumStock: z.number().min(0).default(10),
  reorderLevel: z.number().min(0).default(20),
  storageRequirements: z.string().optional(),
  storageConditions: z.string().optional(),
  description: z.string().optional(),
  isActive: z.boolean().default(true),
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
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"));
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
    const search = searchParams.get("search") || "";
    const category = searchParams.get("category");
    const isActive = searchParams.get("isActive");
    const skip = (page - 1) * limit;

    const query: any = {};
    if (search) {
      const re = new RegExp(search, "i");
      query.$or = [
        { name: re },
        { genericName: re },
        { productCode: re },
        { barcode: re },
      ];
    }
    if (category) query.category = category;
    if (isActive !== null && isActive !== undefined) {
      query.isActive = isActive === "true";
    }

    const products = await LabProduct.find(query)
      .populate("supplier", "name phone")
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await LabProduct.countDocuments(query);
    return NextResponse.json({
      success: true,
      data: products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load products" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const auth = await requireLabInventory(req, true);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const body = await req.json();
    const v = productSchema.safeParse(body);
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
    const data = v.data;
    // Duplicate barcode/code detection
    if (data.barcode) {
      const dup = await LabProduct.findOne({ barcode: data.barcode });
      if (dup) {
        return NextResponse.json(
          { success: false, error: `Barcode already used by ${dup.name}` },
          { status: 409 },
        );
      }
    }
    if (data.productCode) {
      const dup = await LabProduct.findOne({ productCode: data.productCode });
      if (dup) {
        return NextResponse.json(
          { success: false, error: "Product code already exists" },
          { status: 409 },
        );
      }
    }
    const product = await LabProduct.create({
      ...data,
      supplier: data.supplier || undefined,
    });
    return NextResponse.json(
      { success: true, data: product },
      { status: 201 },
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create product" },
      { status: 500 },
    );
  }
}