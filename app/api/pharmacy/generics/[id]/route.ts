// app/api/pharmacy/generics/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { GenericMedicine } from "@/lib/models/GenericMedicine";
import { GenericMedicineIngredient } from "@/lib/models/GenericMedicineIngredient";
import { GenericMedicineSynonym } from "@/lib/models/GenericMedicineSynonym";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const updateGenericSchema = z.object({
  name: z.string().min(1).optional(),
  genericId: z.string().optional(),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  alternativeNames: z.array(z.string()).optional(),
  ingredients: z
    .array(z.object({ name: z.string().min(1), strength: z.string().optional() }))
    .optional(),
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
    !["admin", "pharmacist", "pharmacy_head", "doctor", "receptionist"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const generic = await GenericMedicine.findById(id);
    if (!generic) {
      return NextResponse.json(
        { success: false, error: "Generic medicine not found" },
        { status: 404 },
      );
    }

    const [ingredients, synonyms] = await Promise.all([
      GenericMedicineIngredient.find({ genericMedicine: id }).sort({ sortOrder: 1 }).lean(),
      GenericMedicineSynonym.find({ genericMedicine: id }).lean(),
    ]);

    return NextResponse.json({
      success: true,
      data: { ...generic.toObject(), ingredients, synonyms },
    });
  } catch (error: any) {
    console.error("Error fetching generic:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch generic" },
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

  if (!payload || !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await req.json();
    const validation = updateGenericSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const updateData: any = { ...validation.data };
    delete updateData.ingredients; // handled separately below

    const generic = await GenericMedicine.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });
    if (!generic) {
      return NextResponse.json(
        { success: false, error: "Generic medicine not found" },
        { status: 404 },
      );
    }

    if (validation.data.ingredients) {
      await GenericMedicineIngredient.deleteMany({ genericMedicine: id });
      if (validation.data.ingredients.length > 0) {
        await GenericMedicineIngredient.insertMany(
          validation.data.ingredients.map((ing, i) => ({
            genericMedicine: id,
            name: ing.name,
            strength: ing.strength,
            role: validation.data.ingredients!.length > 1 ? "combination" : "active",
            sortOrder: i,
          })),
        );
      }
    }

    return NextResponse.json({ success: true, data: generic });
  } catch (error: any) {
    console.error("Error updating generic:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update generic" },
      { status: 500 },
    );
  }
}