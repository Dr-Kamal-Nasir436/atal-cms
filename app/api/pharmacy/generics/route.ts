// app/api/pharmacy/generics/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { GenericMedicine } from "@/lib/models/GenericMedicine";
import { GenericMedicineIngredient } from "@/lib/models/GenericMedicineIngredient";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const createGenericSchema = z.object({
  name: z.string().min(1),
  genericId: z.string().optional(),
  nameDari: z.string().optional(),
  namePashto: z.string().optional(),
  alternativeNames: z.array(z.string()).optional(),
  ingredients: z
    .array(z.object({ name: z.string().min(1), strength: z.string().optional() }))
    .optional(),
  isActive: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head", "doctor", "receptionist"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(parseInt(searchParams.get("page") || "1"), 1);
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 200);
    const search = (searchParams.get("search") || "").trim();
    const skip = (page - 1) * limit;

    const query: any = {};
    if (search) {
      // Partial match on name, alternative names, or INN synonyms
      const regex = new RegExp(search, "i");
      query.$or = [
        { name: regex },
        { alternativeNames: regex },
      ];
    }

    const [items, total] = await Promise.all([
      GenericMedicine.find(query)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      GenericMedicine.countDocuments(query),
    ]);

    return NextResponse.json({
      success: true,
      data: items,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching generics:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch generics" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (!payload || !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validation = createGenericSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    if (validation.data.genericId) {
      const existing = await GenericMedicine.findOne({ genericId: validation.data.genericId });
      if (existing) {
        return NextResponse.json(
          { success: false, error: "Generic ID already exists" },
          { status: 400 },
        );
      }
    }

    const generic = await GenericMedicine.create({
      name: validation.data.name,
      genericId: validation.data.genericId || undefined,
      nameDari: validation.data.nameDari,
      namePashto: validation.data.namePashto,
      alternativeNames: validation.data.alternativeNames || [],
      isActive: validation.data.isActive ?? true,
    });

    if (validation.data.ingredients && validation.data.ingredients.length > 0) {
      await GenericMedicineIngredient.insertMany(
        validation.data.ingredients.map((ing, i) => ({
          genericMedicine: generic._id,
          name: ing.name,
          strength: ing.strength,
          role: validation.data.ingredients!.length > 1 ? "combination" : "active",
          sortOrder: i,
        })),
      );
    }

    return NextResponse.json({ success: true, data: generic }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating generic:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create generic" },
      { status: 500 },
    );
  }
}