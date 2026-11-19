// app/api/pharmacy/pos/sales/route.ts
import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/dbConnect";
import { PharmacySale } from "@/lib/models/PharmacySale";
import { Medicine } from "@/lib/models/Medicine";
import { MedicineStock } from "@/lib/models/MedicineStock";
import { StockMovement } from "@/lib/models/StockMovement";
import { CashierSession } from "@/lib/models/CashierSession";
import { Payment } from "@/lib/models/Payment";
import { getTokenPayload } from "@/lib/auth/jwt";
import mongoose from "mongoose";
import { z } from "zod";

const saleItemSchema = z.object({
  medicine: z.string().min(1),
  medicineStock: z.string().min(1),
  name: z.string().min(1),
  batchNumber: z.string().min(1),
  expiryDate: z.string().min(1),
  quantity: z.number().min(1),
  unitPrice: z.number().min(0),
  discount: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).default(0),
});

const saleSchema = z.object({
  saleType: z.enum(["pos", "walkin"]).default("pos"),
  customerName: z.string().min(1),
  customerPhone: z.string().min(1),
  customerEmail: z.string().email().optional(),
  customer: z.string().optional(), // Patient ID
  items: z.array(saleItemSchema).min(1),
  discountAmount: z.number().min(0).default(0),
  taxAmount: z.number().min(0).default(0),
  amountPaid: z.number().min(0),
  paymentMethod: z.enum(["cash", "card", "insurance", "mobile", "credit", "mixed"]).default("cash"),
  paymentDetails: z.object({
    cash: z.number().min(0).default(0),
    card: z.number().min(0).default(0),
    insurance: z.number().min(0).default(0),
    mobile: z.number().min(0).default(0),
    credit: z.number().min(0).default(0),
  }).optional(),
  cashierSession: z.string().optional(),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

// FEFO allocation helper — single clean decrement per batch, returns allocations with cost
async function allocateStockFEFO(
  medicineId: string,
  quantity: number,
  session: mongoose.ClientSession,
) {
  const stockBatches = await MedicineStock.find({
    medicine: medicineId,
    availableQuantity: { $gt: 0 },
    expiryDate: { $gt: new Date() },
    status: { $in: ["available", "partial"] },
  })
    .sort({ expiryDate: 1, receivedDate: 1 }) // FEFO: First Expired, First Out
    .session(session);

  let remainingQty = quantity;
  const allocations: {
    medicineStockId: mongoose.Types.ObjectId;
    batchNumber: string;
    expiryDate: Date;
    quantity: number;
    unitCost: number;
    sellingPrice: number;
    previousQuantity: number;
    newQuantity: number;
  }[] = [];

  for (const batch of stockBatches) {
    if (remainingQty <= 0) break;

    const available = batch.availableQuantity;
    const allocateQty = Math.min(available, remainingQty);

    const previousQuantity = batch.quantity;
    // Single clean decrement: reduce quantity, keep reservedQuantity unchanged
    // (no prior reservation in this flow). Pre-save recomputes availableQuantity.
    batch.quantity = batch.quantity - allocateQty;
    await batch.save({ session });

    allocations.push({
      medicineStockId: batch._id as mongoose.Types.ObjectId,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      quantity: allocateQty,
      unitCost: batch.unitCost,
      sellingPrice: batch.sellingPrice,
      previousQuantity,
      newQuantity: batch.quantity,
    });

    remainingQty -= allocateQty;
  }

  if (remainingQty > 0) {
    // Rollback decrements
    for (const alloc of allocations) {
      const batch = await MedicineStock.findById(alloc.medicineStockId).session(session);
      if (batch) {
        batch.quantity += alloc.quantity;
        await batch.save({ session });
      }
    }
    throw new Error(`Insufficient stock. Available: ${quantity - remainingQty}, Requested: ${quantity}`);
  }

  return allocations;
}

export async function POST(req: NextRequest) {
  await dbConnect();
  const payload = await getTokenPayload(req);

  if (
    !payload ||
    !(
      payload.role === "admin" ||
      payload.role === "pharmacist" ||
      payload.role === "pharmacy_head" ||
      payload.role === "receptionist"
    )
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const validation = saleSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { success: false, error: "Validation failed", details: validation.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    // Idempotency protection against duplicate payments
    if (validation.data.idempotencyKey) {
      const existing = await PharmacySale.findOne({
        idempotencyKey: validation.data.idempotencyKey,
        status: "completed",
      });
      if (existing) {
        return NextResponse.json({
          success: true,
          idempotent: true,
          data: existing,
          message: "Sale already processed",
        });
      }
    }

    // Validate cashier session if provided
    let cashierSession = null;
    if (validation.data.cashierSession) {
      cashierSession = await CashierSession.findById(validation.data.cashierSession);
      if (!cashierSession) {
        return NextResponse.json(
          { success: false, error: "Cashier session not found" },
          { status: 404 },
        );
      }
      if (cashierSession.status !== "open") {
        return NextResponse.json(
          { success: false, error: "Cashier session is not open" },
          { status: 400 },
        );
      }
      if (cashierSession.cashier.toString() !== payload.id) {
        return NextResponse.json(
          { success: false, error: "Cashier session belongs to another user" },
          { status: 403 },
        );
      }
    } else {
      // Find active cashier session for this user
      cashierSession = await CashierSession.findOne({
        cashier: payload.id,
        status: "open",
      });
    }

    // Verify medicines and check stock
    for (const item of validation.data.items) {
      const medicine = await Medicine.findById(item.medicine);
      if (!medicine) {
        return NextResponse.json(
          { success: false, error: `Medicine not found: ${item.medicine}` },
          { status: 404 },
        );
      }

      const stock = await MedicineStock.findById(item.medicineStock);
      if (!stock) {
        return NextResponse.json(
          { success: false, error: `Stock batch not found: ${item.medicineStock}` },
          { status: 404 },
        );
      }

      if (stock.availableQuantity < item.quantity) {
        return NextResponse.json(
          { success: false, error: `Insufficient stock for ${medicine.name} (batch: ${stock.batchNumber}). Available: ${stock.availableQuantity}` },
          { status: 400 },
        );
      }

      if (stock.expiryDate <= new Date()) {
        return NextResponse.json(
          { success: false, error: `Cannot sell expired medicine: ${medicine.name} (batch: ${stock.batchNumber})` },
          { status: 400 },
        );
      }
    }

    // Calculate totals
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    const processedItems = [];

    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      // Track movements to link to the sale after it's created
      const pendingMovements: { alloc: any; item: any }[] = [];

      for (const item of validation.data.items) {
        const discountAmount = (item.unitPrice * item.quantity * item.discount) / 100;
        const taxableAmount = item.unitPrice * item.quantity - discountAmount;
        const taxAmount = (taxableAmount * item.taxRate) / 100;
        const totalPrice = taxableAmount + taxAmount;

        subtotal += item.unitPrice * item.quantity;
        totalDiscount += discountAmount;
        totalTax += taxAmount;

        // Allocate stock using FEFO (single decrement per batch, already saved)
        const allocations = await allocateStockFEFO(item.medicine, item.quantity, session);

        // Compute weighted cost from FEFO allocations
        const totalCost = allocations.reduce((sum, a) => sum + a.unitCost * a.quantity, 0);
        const costPrice = item.quantity > 0 ? totalCost / item.quantity : 0;
        const profit = totalPrice - totalCost;

        // Track movements to create after sale (need saleId for referenceId)
        for (const alloc of allocations) {
          pendingMovements.push({ alloc, item });
        }

        // For the sale item, use the first allocation's batch as the primary reference
        const primaryAlloc = allocations[0];
        processedItems.push({
          medicine: item.medicine,
          medicineStock: primaryAlloc.medicineStockId,
          name: item.name,
          batchNumber: primaryAlloc.batchNumber,
          expiryDate: primaryAlloc.expiryDate,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          discountAmount,
          taxRate: item.taxRate,
          taxAmount,
          totalPrice,
          costPrice,
          profit,
        });
      }

      const totalAmount = subtotal - totalDiscount + totalTax;
      const balance = totalAmount - validation.data.amountPaid;

      // Determine payment status
      let paymentStatus: "pending" | "partial" | "paid" = "pending";
      if (validation.data.amountPaid >= totalAmount) {
        paymentStatus = "paid";
      } else if (validation.data.amountPaid > 0) {
        paymentStatus = "partial";
      }

      // Create the sale
      const sale = new PharmacySale({
        saleType: validation.data.saleType,
        customerName: validation.data.customerName,
        customerPhone: validation.data.customerPhone,
        customerEmail: validation.data.customerEmail,
        customer: validation.data.customer,
        items: processedItems,
        subtotal,
        discountAmount: totalDiscount,
        taxAmount: totalTax,
        totalAmount,
        amountPaid: validation.data.amountPaid,
        balance,
        paymentMethod: validation.data.paymentMethod,
        paymentDetails: validation.data.paymentDetails,
        paymentStatus,
        status: "completed",
        saleDate: new Date(),
        soldBy: payload.id,
        finalizedAt: new Date(),
        finalizedBy: payload.id,
        cashierSession: cashierSession?._id,
        idempotencyKey: validation.data.idempotencyKey,
        notes: validation.data.notes,
      });

      await sale.save({ session });

      // Create stock movements per FEFO allocation, linked to this sale
      for (const { alloc, item } of pendingMovements) {
        const movement = new StockMovement({
          medicine: item.medicine,
          medicineStock: alloc.medicineStockId,
          type: "sale",
          quantity: -alloc.quantity,
          previousQuantity: alloc.previousQuantity,
          newQuantity: alloc.newQuantity,
          unitCost: alloc.unitCost,
          sellingPrice: alloc.sellingPrice,
          referenceId: sale.saleId,
          referenceType: "pharmacy_sale",
          referenceModel: "PharmacySale",
          batchNumber: alloc.batchNumber,
          expiryDate: alloc.expiryDate,
          customer: validation.data.customerName,
          performedBy: payload.id,
        });
        await movement.save({ session });
      }

      // Create payment record
      if (validation.data.amountPaid > 0) {
        const payment = new Payment({
          patient: validation.data.customer || undefined,
          paymentMethod: validation.data.paymentMethod,
          amount: validation.data.amountPaid,
          netAmount: validation.data.amountPaid,
          status: "completed",
          paymentDate: new Date(),
          collectedBy: payload.id,
          department: "pharmacy",
          serviceType: "medicine_sale",
          notes: `Sale ${sale.saleId} - ${sale.invoiceNumber}`,
        });
        await payment.save({ session });
      }

      // Update cashier session
      if (cashierSession) {
        cashierSession.totalSales += totalAmount;
        cashierSession.transactionCount += 1;
        
        switch (validation.data.paymentMethod) {
          case "cash":
            cashierSession.totalCashSales += validation.data.amountPaid;
            cashierSession.expectedCash += validation.data.amountPaid;
            break;
          case "card":
            cashierSession.totalCardSales += validation.data.amountPaid;
            break;
          case "insurance":
            cashierSession.totalInsuranceSales += validation.data.amountPaid;
            break;
          case "mobile":
            cashierSession.totalMobileSales += validation.data.amountPaid;
            break;
          case "credit":
            cashierSession.totalCreditSales += validation.data.amountPaid;
            break;
          case "mixed":
            if (validation.data.paymentDetails) {
              cashierSession.totalCashSales += validation.data.paymentDetails.cash || 0;
              cashierSession.totalCardSales += validation.data.paymentDetails.card || 0;
              cashierSession.totalInsuranceSales += validation.data.paymentDetails.insurance || 0;
              cashierSession.totalMobileSales += validation.data.paymentDetails.mobile || 0;
              cashierSession.totalCreditSales += validation.data.paymentDetails.credit || 0;
              cashierSession.expectedCash += validation.data.paymentDetails.cash || 0;
            }
            break;
        }
        
        await cashierSession.save({ session });
      }

      // Update supplier balance if needed (for credit purchases tracking)
      // This would be handled separately in finance module

      await session.commitTransaction();

      return NextResponse.json({
        success: true,
        data: sale,
        message: "Sale completed successfully",
      });
    } catch (error: any) {
      await session.abortTransaction();
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error: any) {
    console.error("Error creating sale:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to create sale" },
      { status: 500 },
    );
  }
}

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

  const isPharmacist = payload.role === "pharmacist";

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = Math.min(parseInt(searchParams.get("limit") || "50"), 100);
    const search = searchParams.get("search") || "";
    const saleType = searchParams.get("saleType");
    const status = searchParams.get("status");
    const paymentStatus = searchParams.get("paymentStatus");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const soldBy = searchParams.get("soldBy");
    const cashierSession = searchParams.get("cashierSession");
    const skip = (page - 1) * limit;

    let query: any = {};

    if (search) {
      query.$or = [
        { saleId: { $regex: search, $options: "i" } },
        { invoiceNumber: { $regex: search, $options: "i" } },
        { customerName: { $regex: search, $options: "i" } },
        { customerPhone: { $regex: search, $options: "i" } },
      ];
    }

    if (saleType) {
      query.saleType = saleType;
    }

    if (status) {
      query.status = status;
    }

    if (paymentStatus) {
      query.paymentStatus = paymentStatus;
    }

    if (startDate || endDate) {
      query.saleDate = {};
      if (startDate) query.saleDate.$gte = new Date(startDate);
      if (endDate) query.saleDate.$lte = new Date(endDate);
    }

    if (soldBy) {
      query.soldBy = soldBy;
    }

    if (cashierSession) {
      query.cashierSession = cashierSession;
    }

    // Role-based filtering
    if (payload.role === "pharmacist") {
      query.soldBy = payload.id;
    }

    const sales = await PharmacySale.find(query)
      .populate("soldBy", "name")
      .populate("finalizedBy", "name")
      .populate("customer", "name patientId")
      .populate("cashierSession", "sessionId")
      .sort({ saleDate: -1 })
      .skip(skip)
      .limit(limit);

    const total = await PharmacySale.countDocuments(query);

    // Filter out financial data for pharmacists
    const filteredSales = sales.map((sale: any) => {
      const saleObj = sale.toObject ? sale.toObject() : sale;
      if (isPharmacist) {
        // Remove financial fields for pharmacists
        const { totalAmount, amountPaid, balance, discountAmount, taxAmount, subtotal, paymentDetails, items, ...rest } = saleObj;
        return {
          ...rest,
          items: items?.map((item: any) => {
            const { totalPrice, costPrice, profit, discountAmount, taxAmount, ...itemRest } = item;
            return itemRest;
          }) || [],
        };
      }
      return saleObj;
    });

    return NextResponse.json({
      success: true,
      data: filteredSales,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    console.error("Error fetching sales:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch sales" },
      { status: 500 },
    );
  }
}