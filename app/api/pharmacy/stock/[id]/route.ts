// app/api/pharmacy/stock/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { Supplier } from "@/lib/models/Supplier";
import { User } from "@/lib/models/User";
import { getTokenPayload } from "@/lib/auth/jwt";

void Supplier;
void User;
import mongoose from "mongoose";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(request);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const stock = await MedicineStock.findById(id)
      .populate("medicine", "name genericName form dosage unit medicineId minimumStock reorderLevel")
      .populate("supplier", "name phone")
      .populate("receivedBy", "name")
      .lean();

    if (!stock) {
      return NextResponse.json({ success: false, error: "Stock batch not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: stock });
  } catch (error: any) {
    console.error("Error fetching stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch stock" },
      { status: 500 },
    );
  }
}

// PUT: update batch details (batchNumber, expiryDate, unitCost, sellingPrice, location)
// Quantity changes must go through /inventory/[id]/adjust to keep the ledger intact.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(request);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    const stock = await MedicineStock.findById(id);
    if (!stock) {
      return NextResponse.json({ success: false, error: "Stock batch not found" }, { status: 404 });
    }

    // Only allow updating metadata fields, not quantity (use adjust route for that)
    if (body.batchNumber !== undefined) stock.batchNumber = String(body.batchNumber).trim();
    if (body.expiryDate !== undefined) stock.expiryDate = new Date(body.expiryDate);
    if (body.unitCost !== undefined) stock.unitCost = Math.max(0, parseFloat(body.unitCost));
    if (body.sellingPrice !== undefined) stock.sellingPrice = Math.max(0, parseFloat(body.sellingPrice));
    if (body.location !== undefined) stock.location = body.location?.trim();
    if (body.notes !== undefined) stock.notes = body.notes?.trim();

    await stock.save();

    return NextResponse.json({
      success: true,
      data: stock,
      message: "Stock batch updated successfully",
    });
  } catch (error: any) {
    console.error("Error updating stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update stock" },
      { status: 500 },
    );
  }
}

// DELETE: soft-void — set quantity to 0 + status damaged, emit movement for audit
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  await dbConnect();
  const payload = await getTokenPayload(request);

  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = await params;
    const stock = await MedicineStock.findById(id).session(session);
    if (!stock) {
      await session.abortTransaction();
      return NextResponse.json({ success: false, error: "Stock batch not found" }, { status: 404 });
    }

    const previousQuantity = stock.quantity;
    stock.quantity = 0;
    stock.reservedQuantity = 0;
    stock.availableQuantity = 0;
    stock.status = "damaged";
    stock.notes = (stock.notes ? stock.notes + " | " : "") + "Voided/deleted";
    await stock.save({ session });

    const movement = new StockMovement({
      medicine: stock.medicine,
      medicineStock: stock._id,
      type: "damage",
      quantity: -previousQuantity,
      previousQuantity,
      newQuantity: 0,
      unitCost: stock.unitCost,
      sellingPrice: stock.sellingPrice,
      referenceId: `VOID-${Date.now()}`,
      referenceType: "stock_adjustment",
      referenceModel: "StockVoid",
      batchNumber: stock.batchNumber,
      expiryDate: stock.expiryDate,
      performedBy: payload.id,
      notes: "Stock batch voided/deleted",
    });
    await movement.save({ session });

    await session.commitTransaction();

    return NextResponse.json({
      success: true,
      message: "Stock batch voided successfully",
    });
  } catch (error: any) {
    await session.abortTransaction();
    console.error("Error deleting stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete stock" },
      { status: 500 },
    );
  } finally {
    await session.endSession();
  }
}