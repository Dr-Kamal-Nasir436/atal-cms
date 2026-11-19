// app/api/pharmacy/quick-stock/suggest/route.ts
// Returns smart suggestions for quick stock entry:
// - last purchase price (from most recent purchase movement)
// - existing selling price (from active batches)
// - existing batches for duplicate detection
// - medicine defaults
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { getTokenPayload } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);
  if (
    !payload ||
    !["admin", "pharmacist", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const medicineId = searchParams.get("medicine");
    if (!medicineId) {
      return NextResponse.json(
        { success: false, error: "medicine query param required" },
        { status: 400 },
      );
    }

    const medicine: any = await Medicine.findById(medicineId).lean();
    if (!medicine) {
      return NextResponse.json(
        { success: false, error: "Medicine not found" },
        { status: 404 },
      );
    }

    const [lastPurchase] = await StockMovement.find({
      medicine: medicineId,
      type: "purchase",
    })
      .sort({ createdAt: -1 })
      .limit(1)
      .lean();

    const batches = await MedicineStock.find({ medicine: medicineId })
      .select("batchNumber expiryDate availableQuantity quantity unitCost sellingPrice status")
      .sort({ expiryDate: 1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: {
        medicine: {
          _id: medicine._id,
          name: medicine.name,
          genericName: medicine.genericName,
          form: medicine.form,
          dosage: medicine.dosage,
          unit: medicine.unit,
          barcode: medicine.barcode,
        },
        suggestedPurchasePrice: lastPurchase?.unitCost ?? medicine.purchasePrice ?? 0,
        suggestedSellingPrice:
          batches.find((b: any) => b.sellingPrice > 0)?.sellingPrice ??
          medicine.sellingPrice ??
          0,
        existingBatches: batches.map((b: any) => ({
          batchNumber: b.batchNumber,
          expiryDate: b.expiryDate,
          availableQuantity: b.availableQuantity,
          status: b.status,
        })),
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load suggestions" },
      { status: 500 },
    );
  }
}