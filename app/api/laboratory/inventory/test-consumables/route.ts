// app/api/laboratory/inventory/test-consumables/route.ts
// Configure which products each lab test consumes (test-to-consumable map).
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabTestConsumable } from "@/lib/models/LabTestConsumable";
import { LabProduct } from "@/lib/models/LabProduct";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import { z } from "zod";

const configSchema = z.object({
  testName: z.string().min(1),
  category: z.string().optional(),
  active: z.boolean().default(true),
  items: z
    .array(
      z.object({
        product: z.string().min(1),
        quantity: z.number().positive(),
      }),
    )
    .min(1),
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
    const testName = searchParams.get("testName");
    const query: any = {};
    if (testName) query.testName = new RegExp(testName, "i");
    const configs = await LabTestConsumable.find(query)
      .populate("items.product", "name productCode unit category")
      .sort({ testName: 1 })
      .lean();
    return NextResponse.json({ success: true, data: configs });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load configs" },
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
    const v = configSchema.safeParse(body);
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
    // validate products
    for (const item of v.data.items) {
      const p = await LabProduct.findById(item.product);
      if (!p) {
        return NextResponse.json(
          { success: false, error: `Product not found: ${item.product}` },
          { status: 404 },
        );
      }
    }
    const config = await LabTestConsumable.findOneAndUpdate(
      { testName: v.data.testName },
      {
        $set: {
          testName: v.data.testName,
          category: v.data.category,
          active: v.data.active,
          items: v.data.items,
          createdBy: auth.auth!.userId,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    return NextResponse.json({ success: true, data: config });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save config" },
      { status: 500 },
    );
  }
}