// app/api/pharmacy/categories/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { MedicineCategory } from "@/lib/models/MedicineCategory";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const categorySchema = z.object({
  name: z.string().min(1),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  description: z.string().optional(),
  parentCategory: z.string().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().default(0),
});

export async function GET(req: NextRequest) {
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
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 500);
    const search = searchParams.get("search") || "";
    const isActive = searchParams.get("isActive");
    const parentOnly = searchParams.get("parentOnly") === "true";
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { nameDari: { $regex: search, $options: "i" } },
        { namePashto: { $regex: search, $options: "i" } },
      ];
    }

    if (isActive !== null && isActive !== undefined) {
      query.isActive = isActive === "true";
    }

    if (parentOnly) {
      query.parentCategory = { $exists: false };
    }

    const categories = await MedicineCategory.find(query)
      .populate("parentCategory", "name")
      .sort({ sortOrder: 1, name: 1 })
      .skip(skip)
      .limit(limit);

    const total = await MedicineCategory.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: categories,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching categories:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch categories" },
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
    const validation = categorySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    if (validation.data.parentCategory) {
      const parent = await MedicineCategory.findById(validation.data.parentCategory);
      if (!parent) {
        return NextResponse.json(
          { success: false, error: "Parent category not found" },
          { status: 404 },
        );
      }
    }

    const category = await MedicineCategory.create(validation.data);
    return NextResponse.json({ success: true, data: category }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating category:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create category" },
      { status: 500 },
    );
  }
}