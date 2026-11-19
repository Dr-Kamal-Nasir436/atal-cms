// app/api/laboratory/inventory/consumption/route.ts
// Records laboratory test consumption. FEFO allocation, atomic, dedupe by
// (test + product + batch) unless force=true for repeat testing.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { LabConsumption } from "@/lib/models/LabConsumption";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import mongoose from "mongoose";
import { z } from "zod";

const itemSchema = z.object({
  product: z.string().min(1),
  quantity: z.number().positive(),
});

const consumptionSchema = z.object({
  test: z.string().optional(),
  patient: z.string().optional(),
  testName: z.string().min(1),
  items: z.array(itemSchema).min(1),
  notes: z.string().optional(),
  // allow repeat consumption for repeat testing
  force: z.boolean().default(false),
});

async function allocateFEFO(
  productId: string,
  quantity: number,
  session: mongoose.ClientSession,
) {
  const batches = await LabProductBatch.find({
    product: productId,
    availableQuantity: { $gt: 0 },
    status: { $in: ["available", "partial"] },
    expiryDate: { $gt: new Date() },
  })
    .sort({ expiryDate: 1, receivedDate: 1 })
    .session(session);

  let remaining = quantity;
  const allocations: any[] = [];
  for (const b of batches) {
    if (remaining <= 0) break;
    const take = Math.min(b.availableQuantity, remaining);
    allocations.push({ batch: b, quantity: take });
    remaining -= take;
  }
  if (remaining > 0) {
    throw new Error(
      `Insufficient stock. Available: ${quantity - remaining}, requested: ${quantity}`,
    );
  }
  return allocations;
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
    const v = consumptionSchema.safeParse(body);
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

    // Duplicate-consumption guard
    if (data.test && !data.force) {
      const existing = await LabConsumption.findOne({ test: data.test });
      if (existing) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Consumption already recorded for this test. Use force=true for repeat testing.",
          },
          { status: 409 },
        );
      }
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const consumptionItems: any[] = [];
      let totalCost = 0;

      for (const item of data.items) {
        const allocations = await allocateFEFO(
          item.product,
          item.quantity,
          session,
        );
        for (const alloc of allocations) {
          const b = alloc.batch;
          const prev = b.quantity;
          b.quantity -= alloc.quantity;
          b.availableQuantity -= alloc.quantity;
          await b.save({ session });

          const movement = new LabStockMovement({
            product: item.product,
            batch: b._id,
            type: "consumption",
            quantity: -alloc.quantity,
            previousQuantity: prev,
            newQuantity: b.quantity,
            unitCost: b.unitCost,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            referenceId: data.test || "",
            referenceType: data.test ? "lab_test" : "manual",
            referenceModel: "LabConsumption",
            patient: data.patient || undefined,
            testName: data.testName,
            performedBy: auth.auth!.userId,
            notes: data.notes,
          });
          await movement.save({ session });

          consumptionItems.push({
            product: item.product,
            batch: b._id,
            batchNumber: b.batchNumber,
            quantity: alloc.quantity,
            unitCost: b.unitCost,
          });
          totalCost += alloc.quantity * b.unitCost;
        }
      }

      const consumption = new LabConsumption({
        test: data.test || undefined,
        patient: data.patient || undefined,
        testName: data.testName,
        items: consumptionItems,
        totalCost,
        recordedBy: auth.auth!.userId,
        notes: data.notes,
      });
      await consumption.save({ session });

      // Link back to LabTest if provided (record consumption reference)
      if (data.test) {
        const { LabTest } = await import("@/lib/models/LabTest");
        await LabTest.findByIdAndUpdate(
          data.test,
          {
            $set: { "processingDetails.consumptionId": consumption._id },
          },
          { session },
        );
      }

      await session.commitTransaction();
      return NextResponse.json(
        {
          success: true,
          data: consumption,
          message: "Consumption recorded",
        },
        { status: 201 },
      );
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Consumption failed" },
      { status: 500 },
    );
  }
}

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
    const test = searchParams.get("test");
    const skip = (page - 1) * limit;
    const query: any = {};
    if (test) query.test = test;
    const rows = await LabConsumption.find(query)
      .populate("test", "testId testName")
      .populate("recordedBy", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();
    const total = await LabConsumption.countDocuments(query);
    return NextResponse.json({
      success: true,
      data: rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load consumption" },
      { status: 500 },
    );
  }
}