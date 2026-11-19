// app/api/pharmacy/categories/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { MedicineCategory } from "@/lib/models/MedicineCategory";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  description: z.string().optional(),
  parentCategory: z.string().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().optional(),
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
    const category = await MedicineCategory.findById(id).populate(
      "parentCategory",
      "name",
    );

    if (!category) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error("Error fetching category:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch category" },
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
    const validation = updateCategorySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    if (validation.data.parentCategory) {
      if (validation.data.parentCategory === id) {
        return NextResponse.json(
          { success: false, error: "Category cannot be its own parent" },
          { status: 400 },
        );
      }
      const parent = await MedicineCategory.findById(validation.data.parentCategory);
      if (!parent) {
        return NextResponse.json(
          { success: false, error: "Parent category not found" },
          { status: 404 },
        );
      }
    }

    const category = await MedicineCategory.findByIdAndUpdate(
      id,
      validation.data,
      { new: true, runValidators: true },
    ).populate("parentCategory", "name");

    if (!category) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error("Error updating category:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update category" },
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

    // Check if category has children
    const children = await MedicineCategory.findOne({ parentCategory: id });
    if (children) {
      return NextResponse.json(
        { success: false, error: "Cannot delete category with subcategories" },
        { status: 400 },
      );
    }

    // Check if category is used by medicines
    const { Medicine } = await import("@/lib/models/Medicine");
    const medicines = await Medicine.findOne({ category: id });
    if (medicines) {
      return NextResponse.json(
        { success: false, error: "Cannot delete category used by medicines" },
        { status: 400 },
      );
    }

    const category = await MedicineCategory.findByIdAndDelete(id);

    if (!category) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, message: "Category deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting category:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete category" },
      { status: 500 },
    );
  }
}