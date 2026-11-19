// app/api/laboratory/inventory/consume-for-test/route.ts
// Reads a test's configured consumables and records consumption at the
// actual-use / results stage. Deduplicates per test unless force=true.
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabTestConsumable } from "@/lib/models/LabTestConsumable";
import { LabConsumption } from "@/lib/models/LabConsumption";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { LabTest } from "@/lib/models/LabTest";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import mongoose from "mongoose";
import { z } from "zod";

const schema = z.object({
  test: z.string().min(1),
  testName: z.string().optional(),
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
  const allocs: any[] = [];
  for (const b of batches) {
    if (remaining <= 0) break;
    const take = Math.min(b.availableQuantity, remaining);
    allocs.push({ batch: b, quantity: take });
    remaining -= take;
  }
  if (remaining > 0) return null; // insufficient -> skip (do not block results)
  return allocs;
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
    const v = schema.safeParse(body);
    if (!v.success)
      return NextResponse.json(
        { success: false, error: "Invalid request" },
        { status: 400 },
      );

    const test = await LabTest.findById(v.data.test);
    if (!test) {
      return NextResponse.json(
        { success: false, error: "Test not found" },
        { status: 404 },
      );
    }

    // Dedupe
    if (!v.data.force) {
      const existing = await LabConsumption.findOne({ test: test._id });
      if (existing) {
        return NextResponse.json({
          success: true,
          skipped: true,
          message: "Materials already consumed for this test",
          data: existing,
        });
      }
    }

    const testName = v.data.testName || test.testName;
    const config = await LabTestConsumable.findOne({
      testName: new RegExp(`^${testName}$`, "i"),
      active: true,
    });
    if (!config || !config.items.length) {
      return NextResponse.json({
        success: true,
        skipped: true,
        message: "No materials configured for this test",
      });
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const consumptionItems: any[] = [];
      let totalCost = 0;
      for (const item of config.items) {
        const allocs = await allocateFEFO(
          item.product.toString(),
          item.quantity,
          session,
        );
        if (!allocs) continue; // insufficient stock -> skip that item
        for (const a of allocs) {
          const b = a.batch;
          const prev = b.quantity;
          b.quantity -= a.quantity;
          b.availableQuantity -= a.quantity;
          await b.save({ session });
          const mv = new LabStockMovement({
            product: item.product,
            batch: b._id,
            type: "consumption",
            quantity: -a.quantity,
            previousQuantity: prev,
            newQuantity: b.quantity,
            unitCost: b.unitCost,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            referenceId: test._id.toString(),
            referenceType: "lab_test",
            referenceModel: "LabConsumption",
            patient: test.patient,
            testName,
            performedBy: auth.auth!.userId,
            notes: `Auto-consumption for test ${test.testId}`,
          });
          await mv.save({ session });
          consumptionItems.push({
            product: item.product,
            batch: b._id,
            batchNumber: b.batchNumber,
            quantity: a.quantity,
            unitCost: b.unitCost,
          });
          totalCost += a.quantity * b.unitCost;
        }
      }

      let consumption: any = null;
      if (consumptionItems.length) {
        consumption = new LabConsumption({
          test: test._id,
          patient: test.patient,
          testName,
          items: consumptionItems,
          totalCost,
          recordedBy: auth.auth!.userId,
          notes: `Auto-consumption for test ${test.testId}`,
        });
        await consumption.save({ session });

        await LabTest.findByIdAndUpdate(
          test._id,
          { $set: { "processingDetails.consumptionId": consumption._id } },
          { session },
        );
      }

      await session.commitTransaction();
      return NextResponse.json({
        success: true,
        skipped: !consumption,
        data: consumption,
        message: consumption
          ? "Materials consumed"
          : "No stock available to consume",
      });
    } catch (e: any) {
      await session.abortTransaction();
      throw e;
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