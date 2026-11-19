// scripts/seed-pharmacy-reference.ts
// Idempotently seeds DosageForm and MedicineUnit reference collections.
//
// Usage:
//   npx tsx scripts/seed-pharmacy-reference.ts --dry-run
//   npx tsx scripts/seed-pharmacy-reference.ts
import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";

loadEnv({ path: ".env.local" });

import { DOSAGE_FORMS, MEDICINE_UNITS } from "../lib/data/pharmacy-reference";

const DRY_RUN = process.argv.includes("--dry-run");
const URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic";

async function main() {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  console.log(
    `Connected to "${mongoose.connection.name}". ${DRY_RUN ? "DRY RUN" : "APPLYING"}`,
  );

  const dosageColl = mongoose.connection.collection("dosageforms");
  const unitColl = mongoose.connection.collection("medicineunits");

  let dosageUpserted = 0;
  let order = 0;
  for (const form of DOSAGE_FORMS) {
    const set: Record<string, unknown> = {
      code: form.code,
      nameEn: form.nameEn,
      isActive: true,
      sortOrder: order,
    };
    if (form.nameDari) set.nameDari = form.nameDari;
    if (form.namePashto) set.namePashto = form.namePashto;
    const existing = await dosageColl.findOne({ code: form.code });
    if (DRY_RUN) {
      console.log(`  [DRY] dosage ${existing ? "update" : "insert"} ${form.code}`);
    } else {
      await dosageColl.updateOne({ code: form.code }, { $set: set }, { upsert: true });
    }
    dosageUpserted++;
    order++;
  }

  let unitUpserted = 0;
  order = 0;
  for (const unit of MEDICINE_UNITS) {
    const set: Record<string, unknown> = {
      code: unit.code,
      nameEn: unit.nameEn,
      isBaseUnit: unit.isBaseUnit,
      isActive: true,
      sortOrder: order,
    };
    if (unit.nameDari) set.nameDari = unit.nameDari;
    if (unit.namePashto) set.namePashto = unit.namePashto;
    const existing = await unitColl.findOne({ code: unit.code });
    if (DRY_RUN) {
      console.log(`  [DRY] unit ${existing ? "update" : "insert"} ${unit.code}`);
    } else {
      await unitColl.updateOne({ code: unit.code }, { $set: set }, { upsert: true });
    }
    unitUpserted++;
    order++;
  }

  console.log("\n=== Summary ===");
  console.log(
    JSON.stringify(
      {
        dosageForms: dosageUpserted,
        units: unitUpserted,
      },
      null,
      2,
    ),
  );

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error("Seed error:", e);
  process.exit(1);
});