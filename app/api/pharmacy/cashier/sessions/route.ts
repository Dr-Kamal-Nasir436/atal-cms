// app/api/pharmacy/cashier/sessions/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { CashierSession } from "@/lib/models/CashierSession";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { getTokenPayload } from "@/lib/auth/jwt";
import { z } from "zod";

const openSessionSchema = z.object({
  openingFloat: z.number().min(0).default(0),
  notes: z.string().optional(),
});

const closeSessionSchema = z.object({
  actualCash: z.number().min(0),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          payload?.role === "pharmacist"
            ? "Forbidden. Cashier reconciliation is restricted for pharmacists."
            : "Unauthorized",
      },
      { status: payload?.role === "pharmacist" ? 403 : 401 },
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const status = searchParams.get("status");
    const cashier = searchParams.get("cashier");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (status) {
      query.status = status;
    }

    if (cashier) {
      query.cashier = cashier;
    } else if (payload.role === "pharmacist") {
      query.cashier = payload.id;
    }

    if (startDate || endDate) {
      query.openedAt = {};
      if (startDate) query.openedAt.$gte = new Date(startDate);
      if (endDate) query.openedAt.$lte = new Date(endDate);
    }

    const sessions = await CashierSession.find(query)
      .populate("cashier", "name")
      .populate("openedBy", "name")
      .populate("closedBy", "name")
      .sort({ openedAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await CashierSession.countDocuments(query);

    return NextResponse.json({
      success: true,
      data: sessions,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching cashier sessions:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch cashier sessions" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !["admin", "pharmacy_head"].includes(payload.role)
  ) {
    return NextResponse.json(
      {
        success: false,
        error:
          payload?.role === "pharmacist"
            ? "Forbidden. Cashier reconciliation is restricted for pharmacists."
            : "Unauthorized",
      },
      { status: payload?.role === "pharmacist" ? 403 : 401 },
    );
  }

  try {
    const body = await req.json();

    // Check if user already has an open session
    const existingSession = await CashierSession.findOne({
      cashier: payload.id,
      status: "open",
    });

    if (existingSession) {
      return NextResponse.json(
        { success: false, error: "You already have an open cashier session", data: existingSession },
        { status: 400 },
      );
    }

    const validation = openSessionSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const session = await CashierSession.create({
      cashier: payload.id,
      openingFloat: validation.data.openingFloat,
      expectedCash: validation.data.openingFloat,
      actualCash: validation.data.openingFloat,
      openedBy: payload.id,
      notes: validation.data.notes,
    });

    return NextResponse.json({ success: true, data: session }, { status: 201 });
  } catch (error: any) {
    console.error("Error opening cashier session:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to open cashier session" },
      { status: 500 },
    );
  }
}