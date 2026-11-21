// app/api/pharmacy/stock/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { Medicine } from "@/lib/models/Medicine";
import { Supplier } from "@/lib/models/Supplier";
import { User } from "@/lib/models/User";
import { getTokenPayload } from "@/lib/auth/jwt";

void Supplier;
void User;

export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    const payload = await getTokenPayload(request);

    if (
      !payload ||
      !["admin", "pharmacist", "pharmacy_head", "receptionist"].includes(payload.role)
    ) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const limit = Math.min(parseInt(searchParams.get("limit") || "100"), 500);

    let query: any = {};
    if (search) {
      const searchRegex = new RegExp(search, "i");
      const matchingMedicines = await Medicine.find({
        $or: [
          { name: searchRegex },
          { genericName: searchRegex },
          { medicineId: searchRegex },
        ],
      })
        .select("_id")
        .limit(200)
        .lean();

      query.$or = [
        { batchNumber: searchRegex },
        { medicine: { $in: matchingMedicines.map((m) => m._id) } },
      ];
    }

    const stocks = await MedicineStock.find(query)
      .populate("medicine", "name genericName form dosage unit medicineId minimumStock reorderLevel")
      .populate("supplier", "name phone")
      .populate("receivedBy", "name")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({
      success: true,
      data: stocks,
      total: stocks.length,
    });
  } catch (error: any) {
    console.error("Error fetching medicine stock:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch medicine stock" },
      { status: 500 },
    );
  }
}

// POST is deprecated — use /api/pharmacy/quick-stock for stock entry.
export async function POST(request: NextRequest) {
  return NextResponse.json(
    {
      success: false,
      error: "Use /api/pharmacy/quick-stock to add stock. This endpoint is deprecated.",
    },
    { status: 405 },
  );
}