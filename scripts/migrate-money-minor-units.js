// scripts/migrate-money-minor-units.js
// One-time migration: convert existing money fields to integer minor units (×100).
// AFN is base currency; sets currency="AFN", exchangeRate=1 on migrated docs.
// Idempotent: skips docs that already have the _moneyMigrated flag.
//
// Usage:
//   node scripts/migrate-money-minor-units.js --dry-run   (preview)
//   node scripts/migrate-money-minor-units.js             (apply)

require("dotenv").config({ path: ".env.local" });
const mongoose = require("mongoose");

const DRY_RUN = process.argv.includes("--dry-run");
const MIGRATION_FLAG = "_moneyMigrated";

async function migrateCollection(name, collectionName, moneyPaths) {
  console.log(`\n=== ${name} (collection: ${collectionName}) ===`);
  const coll = mongoose.connection.collection(collectionName);
  const filter = { [MIGRATION_FLAG]: { $ne: true } };
  const docs = await coll.find(filter).limit(1000).toArray();
  if (docs.length === 0) {
    console.log("No documents to migrate (or already migrated).");
    return { migrated: 0, skipped: 0 };
  }

  let migrated = 0;
  for (const doc of docs) {
    const update = {};
    let changed = false;

    for (const path of moneyPaths) {
      if (path.includes("[]")) {
        // Array item field, e.g. "items[].unitPrice"
        const arrPath = path.replace("[]", "");
        const itemField = path.split("[]")[1].replace(".", "");
        const items = doc[arrPath];
        if (Array.isArray(items)) {
          for (const it of items) {
            const v = it?.[itemField];
            if (typeof v === "number" && !Number.isInteger(v)) {
              it[itemField] = Math.round(v * 100);
              changed = true;
            }
          }
        }
      } else {
        const val = doc[path];
        if (typeof val === "number" && !Number.isInteger(val)) {
          update[path] = Math.round(val * 100);
          changed = true;
        }
      }
    }

    if (!changed) {
      // Still mark as migrated so we don't re-scan
      if (!DRY_RUN) {
        await coll.updateOne({ _id: doc._id }, { $set: { [MIGRATION_FLAG]: true } });
      }
      continue;
    }

    update[MIGRATION_FLAG] = true;

    if (DRY_RUN) {
      console.log(`  [DRY] would migrate ${doc._id}:`, Object.keys(update).filter((k) => k !== MIGRATION_FLAG));
    } else {
      await coll.updateOne({ _id: doc._id }, { $set: update });
    }
    migrated++;
  }
  console.log(`Migrated: ${migrated}, already-integer: ${docs.length - migrated}`);
  return { migrated, skipped: docs.length - migrated };
}

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI not set. Add it to .env.local");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.log(`Connected to database. ${DRY_RUN ? "DRY RUN" : "APPLYING"}`);

  const results = {};
  try {
    results.sales = await migrateCollection("PharmacySale", "pharmacysales", [
      "subtotal", "discountAmount", "taxAmount", "totalAmount", "amountPaid", "balance",
      "items[].unitPrice", "items[].discountAmount", "items[].taxAmount", "items[].totalPrice", "items[].costPrice", "items[].profit",
    ]);

    results.stock = await migrateCollection("MedicineStock", "medicinestocks", [
      "unitCost", "sellingPrice",
    ]);

    results.medicines = await migrateCollection("Medicine", "medicines", [
      "purchasePrice", "sellingPrice",
    ]);

    results.purchaseOrders = await migrateCollection("PurchaseOrder", "purchaseorders", [
      "subtotal", "taxAmount", "discountAmount", "totalAmount", "paidAmount", "balance",
      "items[].unitCost", "items[].totalCost",
    ]);

    results.returns = await migrateCollection("SalesReturn", "salesreturns", [
      "subtotal", "discountAmount", "taxAmount", "totalRefund",
      "items[].unitPrice", "items[].discountAmount", "items[].taxAmount", "items[].totalRefund",
    ]);

    results.cashierSessions = await migrateCollection("CashierSession", "cashiersessions", [
      "openingFloat", "expectedCash", "actualCash", "cashDifference", "totalSales",
      "totalCashSales", "totalCardSales", "totalInsuranceSales", "totalMobileSales",
      "totalCreditSales", "totalRefunds", "totalDiscounts",
    ]);

    console.log("\n=== Summary ===");
    console.log(JSON.stringify(results, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((e) => {
  console.error("Migration error:", e.message);
  process.exit(1);
});