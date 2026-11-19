// app/api/laboratory/inventory/batches/[id]/adjust/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { LabProductBatch } from "@/lib/models/LabProductBatch";
import { LabStockMovement } from "@/lib/models/LabStockMovement";
import { requireLabInventory } from "@/lib/lab/inventory-auth";
import mongoose from "mongoose";
import { z } from "zod";

const adjustSchema = z.object({
  type: z.enum([
    "add",
    "remove",
    "damage",
    "expire",
    "quarantine",
    "release",
    "transfer",
    "physical_count",
  ]),
  quantity: z.number().min(0).optional(),
  reason: z.string().min(1),
  notes: z.string().optional(),
  // for transfer
  targetLocation: z.string().optional(),
  // for physical_count: the counted quantity
  countedQuantity: z.number().min(0).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const auth = await requireLabInventory(req, true);
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status },
    );
  }
  try {
    const { id } = await params;
    const body = await req.json();
    const v = adjustSchema.safeParse(body);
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
    const batch = await LabProductBatch.findById(id);
    if (!batch) {
      return NextResponse.json(
        { success: false, error: "Batch not found" },
        { status: 404 },
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const { type, reason, notes, quantity, targetLocation, countedQuantity } =
        v.data;
      const previousQuantity = batch.quantity;
      let newQuantity = batch.quantity;
      let movementType:
        | "adjustment"
        | "damage"
        | "expiry"
        | "transfer"
        | "return" = "adjustment";

      switch (type) {
        case "add": {
          const q = quantity || 0;
          newQuantity = batch.quantity + q;
          batch.quantity = newQuantity;
          batch.availableQuantity += q;
          break;
        }
        case "remove": {
          const q = quantity || 0;
          if (batch.availableQuantity < q)
            throw new Error(
              `Insufficient available stock. Available: ${batch.availableQuantity}`,
            );
          newQuantity = batch.quantity - q;
          batch.quantity = newQuantity;
          batch.availableQuantity -= q;
          break;
        }
        case "damage": {
          const q = quantity || 0;
          if (batch.availableQuantity < q)
            throw new Error("Insufficient available stock for damage");
          newQuantity = batch.quantity - q;
          batch.quantity = newQuantity;
          batch.availableQuantity -= q;
          movementType = "damage";
          break;
        }
        case "expire": {
          const q = quantity || 0;
          if (batch.availableQuantity < q)
            throw new Error("Insufficient available stock for expiry");
          newQuantity = batch.quantity - q;
          batch.quantity = newQuantity;
          batch.availableQuantity -= q;
          movementType = "expiry";
          break;
        }
        case "quarantine": {
          batch.status = "quarantine";
          movementType = "adjustment";
          break;
        }
        case "release": {
          // recompute status on save
          batch.status = "available";
          movementType = "adjustment";
          break;
        }
        case "transfer": {
          const loc = targetLocation?.trim();
          if (!loc) throw new Error("Target location required for transfer");
          batch.location = loc;
          movementType = "transfer";
          break;
        }
        case "physical_count": {
          if (countedQuantity === undefined)
            throw new Error("countedQuantity required for physical count");
          newQuantity = countedQuantity;
          batch.quantity = countedQuantity;
          batch.availableQuantity = countedQuantity;
          movementType = "adjustment";
          break;
        }
      }

      await batch.save({ session });

      const delta =
        type === "physical_count"
          ? newQuantity - previousQuantity
          : type === "quarantine" || type === "release" || type === "transfer"
          ? 0
          : newQuantity - previousQuantity;

      const movement = new LabStockMovement({
        product: batch.product,
        batch: batch._id,
        type: movementType,
        quantity: delta,
        previousQuantity,
        newQuantity: batch.quantity,
        unitCost: batch.unitCost,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        referenceId: `ADJ-${Date.now()}`,
        referenceType: "stock_adjustment",
        referenceModel: "LabAdjustment",
        performedBy: auth.auth!.userId,
        notes: `${type.toUpperCase()}: ${reason}${notes ? ` - ${notes}` : ""}${
          type === "transfer" && targetLocation
            ? ` -> ${targetLocation}`
            : ""
        }`,
      });
      await movement.save({ session });

      await session.commitTransaction();
      return NextResponse.json({
        success: true,
        data: { batch, movement },
        message: "Stock adjusted",
      });
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Adjustment failed" },
      { status: 500 },
    );
  }
}