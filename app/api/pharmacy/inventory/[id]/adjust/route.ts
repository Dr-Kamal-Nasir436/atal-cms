// app/api/pharmacy/inventory/[id]/adjust/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const adjustSchema = z.object({
  type: z.enum(["add", "remove", "damage", "expire"]),
  quantity: z.number().min(1),
  reason: z.string().min(1),
  notes: z.string().optional(),
});

export async function POST(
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
    const validation = adjustSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const { type, quantity, reason, notes } = validation.data;

    const stock = await MedicineStock.findById(id);
    if (!stock) {
      return NextResponse.json(
        { success: false, error: "Stock batch not found" },
        { status: 404 },
      );
    }

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      let previousQuantity = stock.quantity;
      let newQuantity = stock.quantity;
      let movementType: "purchase" | "sale" | "return" | "adjustment" | "damage" | "expiry" = "adjustment";

      switch (type) {
        case "add":
          newQuantity = stock.quantity + quantity;
          stock.quantity = newQuantity;
          stock.availableQuantity += quantity;
          movementType = "purchase";
          break;
        case "remove":
          if (stock.availableQuantity < quantity) {
            throw new Error(`Insufficient available stock. Available: ${stock.availableQuantity}`);
          }
          newQuantity = stock.quantity - quantity;
          stock.quantity = newQuantity;
          stock.availableQuantity -= quantity;
          movementType = "sale";
          break;
        case "damage":
          if (stock.availableQuantity < quantity) {
            throw new Error(`Insufficient available stock. Available: ${stock.availableQuantity}`);
          }
          newQuantity = stock.quantity - quantity;
          stock.quantity = newQuantity;
          stock.availableQuantity -= quantity;
          stock.status = "damaged";
          movementType = "damage";
          break;
        case "expire":
          if (stock.availableQuantity < quantity) {
            throw new Error(`Insufficient available stock. Available: ${stock.availableQuantity}`);
          }
          newQuantity = stock.quantity - quantity;
          stock.quantity = newQuantity;
          stock.availableQuantity -= quantity;
          stock.status = "expired";
          movementType = "expiry";
          break;
      }

      await stock.save({ session });

      // Create stock movement record
      const movement = new StockMovement({
        medicine: stock.medicine,
        medicineStock: stock._id,
        type: movementType,
        quantity: type === "add" ? quantity : -quantity,
        previousQuantity,
        newQuantity,
        unitCost: stock.unitCost,
        sellingPrice: stock.sellingPrice,
        referenceId: `ADJ-${Date.now()}`,
        referenceType: "stock_adjustment",
        referenceModel: "ManualAdjustment",
        batchNumber: stock.batchNumber,
        expiryDate: stock.expiryDate,
        performedBy: payload.id,
        notes: `${type.toUpperCase()}: ${reason}${notes ? ` - ${notes}` : ""}`,
      });

      await movement.save({ session });

      await session.commitTransaction();

      return NextResponse.json({
        success: true,
        data: { stock, movement },
        message: "Stock adjusted successfully",
      });
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    console.error("Error adjusting stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to adjust stock" },
      { status: 500 },
    );
  }
}