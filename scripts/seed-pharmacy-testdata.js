// scripts/seed-pharmacy-testdata.js
// Inserts deterministic pharmacy test data into the zafaran-clinic DB so the
// reports/analytics aggregations can be validated against known numbers.
// Usage: node scripts/seed-pharmacy-testdata.js [--clean]
const mongoose = require("mongoose");

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic";
const CLEAN = process.argv.includes("--clean");

const DAY = 24 * 60 * 60 * 1000;
const now = new Date();
const iso = (d) => new Date(d);

async function main() {
  await mongoose.connect(URI);
  const db = mongoose.connection.db;
  const oid = (s) => new mongoose.Types.ObjectId(s);

  const adminId = oid("6afc505f406fd592e10a95e8");

  if (CLEAN) {
    for (const c of [
      "medicinestocks",
      "medicines",
      "medicinecategories",
      "suppliers",
      "pharmacysales",
      "purchaseorders",
      "salesreturns",
      "cashiersessions",
      "stockmovements",
    ]) {
      await db.collection(c).deleteMany({});
    }
    console.log("Cleaned pharmacy collections");
    await mongoose.disconnect();
    return;
  }

  // Wipe prior seed to keep deterministic
  for (const c of [
    "medicinestocks",
    "medicines",
    "medicinecategories",
    "suppliers",
    "pharmacysales",
    "purchaseorders",
    "salesreturns",
    "cashiersessions",
    "stockmovements",
  ]) {
    await db.collection(c).deleteMany({});
  }

  // Category
  const cat = {
    _id: oid(),
    categoryId: "CATTEST01",
    name: "Test Analgesics",
    isActive: true,
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("medicinecategories").insertOne(cat);

  // Suppliers
  const sup1 = { _id: oid(), supplierId: "SUPTEST01", name: "Test Pharma Co", phone: "0700000001", currentBalance: 0, isActive: true, category: "pharmacy", createdAt: now, updatedAt: now };
  const sup2 = { _id: oid(), supplierId: "SUPTEST02", name: "Test Meds Ltd", phone: "0700000002", currentBalance: 0, isActive: true, category: "pharmacy", createdAt: now, updatedAt: now };
  await db.collection("suppliers").insertMany([sup1, sup2]);

  // Medicines
  const meds = [
    { _id: oid(), medicineId: "MEDTP001", name: "Paracetamol 500mg", genericName: "Paracetamol", category: cat._id, form: "Tablet", dosage: "500mg", unit: "tablet", minimumStock: 20, reorderLevel: 20, purchasePrice: 5, sellingPrice: 10, isActive: true, createdAt: now, updatedAt: now },
    { _id: oid(), medicineId: "MEDTP002", name: "Amoxicillin 250mg", genericName: "Amoxicillin", category: cat._id, form: "Capsule", dosage: "250mg", unit: "capsule", minimumStock: 30, reorderLevel: 30, purchasePrice: 8, sellingPrice: 15, isActive: true, createdAt: now, updatedAt: now },
    { _id: oid(), medicineId: "MEDTP003", name: "Cetirizine 10mg", genericName: "Cetirizine", category: cat._id, form: "Tablet", dosage: "10mg", unit: "tablet", minimumStock: 15, reorderLevel: 15, purchasePrice: 4, sellingPrice: 8, isActive: true, createdAt: now, updatedAt: now },
    { _id: oid(), medicineId: "MEDTP004", name: "Ibuprofen 400mg", genericName: "Ibuprofen", category: cat._id, form: "Tablet", dosage: "400mg", unit: "tablet", minimumStock: 10, reorderLevel: 10, purchasePrice: 6, sellingPrice: 12, isActive: true, createdAt: now, updatedAt: now },
    { _id: oid(), medicineId: "MEDTP005", name: "Aspirin 75mg", genericName: "Aspirin", category: cat._id, form: "Tablet", dosage: "75mg", unit: "tablet", minimumStock: 10, reorderLevel: 10, purchasePrice: 3, sellingPrice: 6, isActive: true, createdAt: now, updatedAt: now },
  ];
  const [m1, m2, m3, m4, m5] = meds.map((m) => m._id);
  await db.collection("medicines").insertMany(meds);

  // Medicine stock batches
  const stocks = [
    // m1 healthy: 100 avail, +180d
    { _id: oid(), medicine: m1, batchNumber: "PCM-001", expiryDate: iso(now.getTime() + 180 * DAY), quantity: 100, reservedQuantity: 0, availableQuantity: 100, unitCost: 5, sellingPrice: 10, supplier: sup1._id, status: "available", receivedDate: now, receivedBy: adminId, createdAt: now, updatedAt: now },
    // m2 low: 8 avail, +90d
    { _id: oid(), medicine: m2, batchNumber: "AMX-001", expiryDate: iso(now.getTime() + 90 * DAY), quantity: 8, reservedQuantity: 0, availableQuantity: 8, unitCost: 8, sellingPrice: 15, supplier: sup1._id, status: "available", receivedDate: now, receivedBy: adminId, createdAt: now, updatedAt: now },
    // m3 near-expiry + low: 5 avail, +10d
    { _id: oid(), medicine: m3, batchNumber: "CET-001", expiryDate: iso(now.getTime() + 10 * DAY), quantity: 5, reservedQuantity: 0, availableQuantity: 5, unitCost: 4, sellingPrice: 8, supplier: sup2._id, status: "available", receivedDate: now, receivedBy: adminId, createdAt: now, updatedAt: now },
    // m4 out of stock: 0 avail
    { _id: oid(), medicine: m4, batchNumber: "IBU-001", expiryDate: iso(now.getTime() + 200 * DAY), quantity: 0, reservedQuantity: 0, availableQuantity: 0, unitCost: 6, sellingPrice: 12, supplier: sup2._id, status: "depleted", receivedDate: now, receivedBy: adminId, createdAt: now, updatedAt: now },
    // m5 expired: 10 avail but expired -5d
    { _id: oid(), medicine: m5, batchNumber: "ASP-EXP", expiryDate: iso(now.getTime() - 5 * DAY), quantity: 10, reservedQuantity: 0, availableQuantity: 10, unitCost: 3, sellingPrice: 6, supplier: sup1._id, status: "expired", receivedDate: now, receivedBy: adminId, createdAt: now, updatedAt: now },
  ];
  const [st1, st2, st3, st4, st5] = stocks.map((s) => s._id);
  await db.collection("medicinestocks").insertMany(stocks);

  // Purchase order (received, AFN)
  const poItems = [
    { medicine: m1, quantity: 100, unitCost: 5, totalCost: 500, receivedQuantity: 100, status: "received" },
    { medicine: m2, quantity: 200, unitCost: 8, totalCost: 1600, receivedQuantity: 200, status: "received" },
  ];
  const po = {
    _id: oid(),
    orderId: "POTEST01",
    supplier: sup1._id,
    status: "received",
    orderDate: now,
    subtotal: 2100,
    taxAmount: 0,
    discountAmount: 0,
    totalAmount: 2100,
    paidAmount: 2100,
    balance: 0,
    paymentStatus: "paid",
    items: poItems,
    createdBy: adminId,
    receivedBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("purchaseorders").insertOne(po);

  // Sale 1 (AFN, completed): MED001 x10 @10, MED002 x5 @15
  const sale1Items = [
    { medicine: m1, medicineStock: st1, name: "Paracetamol 500mg", batchNumber: "PCM-001", expiryDate: stocks[0].expiryDate, quantity: 10, unitPrice: 10, discount: 0, discountAmount: 0, taxRate: 0, taxAmount: 0, totalPrice: 100, costPrice: 5, profit: 50 },
    { medicine: m2, medicineStock: st2, name: "Amoxicillin 250mg", batchNumber: "AMX-001", expiryDate: stocks[1].expiryDate, quantity: 5, unitPrice: 15, discount: 0, discountAmount: 0, taxRate: 0, taxAmount: 0, totalPrice: 75, costPrice: 8, profit: 35 },
  ];
  const sale1 = {
    _id: oid(),
    saleId: "SALESTP01",
    invoiceNumber: "INVTP0001",
    saleType: "pos",
    customerName: "Walk-in A",
    customerPhone: "0780000001",
    items: sale1Items,
    subtotal: 175,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: 175,
    amountPaid: 175,
    balance: 0,
    paymentMethod: "cash",
    paymentStatus: "paid",
    status: "completed",
    saleDate: now,
    soldBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("pharmacysales").insertOne(sale1);

  // Sale 2 (AFN, completed): MED001 x10 @10
  const sale2Items = [
    { medicine: m1, medicineStock: st1, name: "Paracetamol 500mg", batchNumber: "PCM-001", expiryDate: stocks[0].expiryDate, quantity: 10, unitPrice: 10, discount: 0, discountAmount: 0, taxRate: 0, taxAmount: 0, totalPrice: 100, costPrice: 5, profit: 50 },
  ];
  const sale2 = {
    _id: oid(),
    saleId: "SALESTP02",
    invoiceNumber: "INVTP0002",
    saleType: "pos",
    customerName: "Walk-in B",
    customerPhone: "0780000002",
    items: sale2Items,
    subtotal: 100,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: 100,
    amountPaid: 100,
    balance: 0,
    paymentMethod: "card",
    paymentStatus: "paid",
    status: "completed",
    saleDate: now,
    soldBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("pharmacysales").insertOne(sale2);

  // Sales return (completed) linked to sale1: MED001 x2 refunded
  const ret = {
    _id: oid(),
    returnId: "RETTP0001",
    originalSale: sale1._id,
    originalInvoiceNumber: sale1.invoiceNumber,
    returnType: "partial",
    items: [
      { medicine: m1, medicineStock: st1, name: "Paracetamol 500mg", batchNumber: "PCM-001", expiryDate: stocks[0].expiryDate, originalQuantity: 10, returnQuantity: 2, unitPrice: 10, discount: 0, discountAmount: 0, taxAmount: 0, totalRefund: 20, reason: "patient_return", condition: "good", restock: true },
    ],
    subtotal: 20,
    discountAmount: 0,
    taxAmount: 0,
    totalRefund: 20,
    refundMethod: "cash",
    refundStatus: "completed",
    customerName: "Walk-in A",
    customerPhone: "0780000001",
    reason: "patient_return",
    processedBy: adminId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection("salesreturns").insertOne(ret);

  // Cashier session (closed, AFN)
  const sess = {
    _id: oid(),
    sessionId: "CSHTP0001",
    cashier: adminId,
    status: "closed",
    openedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
    closedAt: now,
    openedBy: adminId,
    closedBy: adminId,
    openingFloat: 1000,
    expectedCash: 1175,
    actualCash: 1175,
    cashDifference: 0,
    totalSales: 175,
    totalCashSales: 175,
    totalCardSales: 0,
    totalInsuranceSales: 0,
    totalMobileSales: 0,
    totalCreditSales: 0,
    totalRefunds: 0,
    totalDiscounts: 0,
    transactionCount: 1,
    cashTransactions: [],
    createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
    updatedAt: now,
  };
  await db.collection("cashiersessions").insertOne(sess);

  // Stock movements (for slow-moving)
  const movs = [
    { _id: oid(), movementId: "MOVTP0001", medicine: m1, medicineStock: st1, type: "purchase", quantity: 100, previousQuantity: 0, newQuantity: 100, unitCost: 5, sellingPrice: 10, referenceId: "POTEST01", referenceType: "purchase_order", batchNumber: "PCM-001", expiryDate: stocks[0].expiryDate, performedBy: adminId, createdAt: now },
    { _id: oid(), movementId: "MOVTP0002", medicine: m1, medicineStock: st1, type: "sale", quantity: -10, previousQuantity: 100, newQuantity: 90, unitCost: 5, sellingPrice: 10, referenceId: "SALESTP01", referenceType: "pharmacy_sale", batchNumber: "PCM-001", expiryDate: stocks[0].expiryDate, performedBy: adminId, createdAt: now },
  ];
  await db.collection("stockmovements").insertMany(movs);

  console.log("Seed complete.");
  console.log(JSON.stringify({
    category: String(cat._id),
    suppliers: [String(sup1._id), String(sup2._id)],
    medicines: meds.map((m) => ({ id: String(m._id), name: m.name })),
    expected: {
      lowStockCount: 2,   // m2 (8<=30), m3 (5<=15)
      outOfStockCount: 1, // m4
      expiredCount: 1,    // m5
      nearExpiryCount: 1, // m3
      totalAlerts: 4,
      salesRevenue: 275,  // 175 + 100
      salesCOGS: 140,     // (5*10+8*5) + (5*10) = 90 + 50
      salesProfit: 135,   // 85 + 50
      profitMarginPct: 49.09,
      returnsTotal: 1,
      returnsRefund: 20,
      returnsItems: 2,
      purchasesOrders: 1,
      purchasesAmount: 2100,
      purchasesPaid: 2100,
      cashierSessions: 1,
      cashierSales: 175,
    },
  }, null, 2));

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});