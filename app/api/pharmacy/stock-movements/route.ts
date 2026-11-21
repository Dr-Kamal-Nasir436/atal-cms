// app/api/pharmacy/stock-movements/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { Medicine } from "@/lib/models/Medicine";
import { StockMovement } from "@/lib/models/StockMovement";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { Supplier } from "@/lib/models/Supplier";
import { User } from "@/lib/models/User";
import { getTokenPayload } from "@/lib/auth/jwt";

export async function GET(req: NextRequest) {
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
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 200);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type");
    const medicine = searchParams.get("medicine");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const performedBy = searchParams.get("performedBy");
    const referenceId = searchParams.get("referenceId");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$or = [
        { movementId: { $regex: search, $options: "i" } },
        { batchNumber: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    if (type) {
      query.type = type;
    }

    if (medicine) {
      query.medicine = medicine;
    }

    if (performedBy) {
      query.performedBy = performedBy;
    }

    if (referenceId) {
      query.referenceId = referenceId;
    }

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const movements = await StockMovement.find(query)
      .populate("medicine", "name form dosage")
      .populate("medicineStock", "batchNumber expiryDate")
      .populate("supplier", "name")
      .populate("performedBy", "name")
      .populate("authorizedBy", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await StockMovement.countDocuments(query);

    // Calculate summary
    const summary = movements.reduce(
      (acc, m) => {
        if (m.quantity > 0) {
          acc.totalIn += m.quantity;
          acc.totalInValue += m.quantity * m.unitCost;
        } else {
          acc.totalOut += Math.abs(m.quantity);
          acc.totalOutValue += Math.abs(m.quantity) * m.unitCost;
        }
        return acc;
      },
      { totalIn: 0, totalOut: 0, totalInValue: 0, totalOutValue: 0 },
    );

    return NextResponse.json({
      success: true,
      data: movements,
      summary,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching stock movements:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch stock movements" },
      { status: 500 },
    );
  }
}