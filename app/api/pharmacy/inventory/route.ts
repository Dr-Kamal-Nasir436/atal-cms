// app/api/pharmacy/inventory/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { Medicine } from "@/lib/models/Medicine";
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
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const expiry = searchParams.get("expiry") || "";
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      // Search in medicine name, batch number, lot number, supplier name
      const medicines = await Medicine.find({
        $or: [
          { name: { $regex: search, $options: "i" } },
          { genericName: { $regex: search, $options: "i" } },
          { barcode: { $regex: search, $options: "i" } },
        ],
      }).select("_id");

      const medicineIds = medicines.map((m) => m._id);
      query.$or = [
        { medicine: { $in: medicineIds } },
        { batchNumber: { $regex: search, $options: "i" } },
        { lotNumber: { $regex: search, $options: "i" } },
      ];
    }

    if (status) {
      query.status = status;
    }

    if (expiry) {
      const days = parseInt(expiry);
      const now = new Date();
      const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      
      if (expiry === "expired") {
        query.expiryDate = { $lt: now };
      } else {
        query.expiryDate = { $gte: now, $lte: futureDate };
      }
    }

    const stock = await MedicineStock.find(query)
      .populate({
        path: "medicine",
        select: "name form dosage sellingPrice barcode genericName",
      })
      .populate({
        path: "supplier",
        select: "name",
      })
      .populate({
        path: "receivedBy",
        select: "name",
      })
      .sort({ expiryDate: 1, receivedDate: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await MedicineStock.countDocuments(query);

    // Enhance with computed fields
    const enhancedStock = stock.map((item: any) => {
      const now = new Date();
      const expiryDate = new Date(item.expiryDate);
      const daysToExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const availablePct = item.quantity > 0 ? (item.availableQuantity / item.quantity) * 100 : 0;

      let expiryStatus = "valid";
      if (daysToExpiry < 0) expiryStatus = "expired";
      else if (daysToExpiry <= 30) expiryStatus = "expiring-soon";
      else if (daysToExpiry <= 90) expiryStatus = "expiring-warning";

      return {
        ...item,
        medicine: item.medicine,
        supplier: item.supplier,
        receivedBy: item.receivedBy,
        availablePercentage: Math.round(availablePct),
        daysToExpiry,
        expiryStatus,
        isLowStock: item.availableQuantity <= 20 && item.availableQuantity > 0,
        isExpired: daysToExpiry < 0,
      };
    });

    return NextResponse.json({
      success: true,
      data: enhancedStock,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching inventory:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch inventory" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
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
    const body = await req.json();
    
    // Validate required fields
    const requiredFields = ["medicine", "batchNumber", "expiryDate", "quantity", "unitCost", "sellingPrice", "supplier"];
    for (const field of requiredFields) {
      if (!body[field]) {
        return NextResponse.json(
          { success: false, error: `Missing required field: ${field}` },
          { status: 400 },
        );
      }
    }

    const stock = await MedicineStock.create({
      ...body,
      receivedBy: payload.id,
      receivedDate: new Date(),
    });

    return NextResponse.json({ success: true, data: stock }, { status: 201 });
  } catch (error: any) {
    console.error("Error creating stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create stock" },
      { status: 500 },
    );
  }
}