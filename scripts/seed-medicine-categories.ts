// scripts/seed-medicine-categories.ts
// Idempotently seeds the category catalog into the `medicinecategories`
// collection. Each category is upserted by its stable `categoryId` (code).
//
// Usage:
//   npx tsx scripts/seed-medicine-categories.ts --dry-run   (preview)
//   npx tsx scripts/seed-medicine-categories.ts             (apply / upsert)
//   npx tsx scripts/seed-medicine-categories.ts --replace   (delete all existing
//        categories first, then seed — use when switching catalogs)
//
// Connection: MONGODB_URI from .env.local (defaults to local zafaran-clinic).
import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";

loadEnv({ path: ".env.local" });

import {
  MEDICINE_CATEGORY_GROUPS,
  TOTAL_CATEGORY_COUNT,
} from "../lib/data/medicine-categories";

const DRY_RUN = process.argv.includes("--dry-run");
const REPLACE = process.argv.includes("--replace");
const URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic";

async function main() {
  if (!process.env.MONGODB_URI) {
    console.warn(
      `MONGODB_URI not set in .env.local — falling back to ${URI}`,
    );
  }

  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  const coll = mongoose.connection.collection("medicinecategories");
  console.log(
    `Connected to "${mongoose.connection.name}". ${DRY_RUN ? "DRY RUN" : "APPLYING"}${
      REPLACE ? " (REPLACE)" : ""
    }`,
  );

  let deleted = 0;
  if (REPLACE) {
    deleted = await coll.countDocuments();
    if (DRY_RUN) {
      console.log(`  [DRY] would delete ${deleted} existing categories`);
    } else {
      const r = await coll.deleteMany({});
      deleted = r.deletedCount ?? deleted;
      console.log(`  Deleted ${deleted} existing categories`);
    }
  }

  let order = 0;
  let upserted = 0;
  let unchanged = 0;
  const codes = new Set<string>();

  for (const group of MEDICINE_CATEGORY_GROUPS) {
    for (const cat of group.categories) {
      if (codes.has(cat.code)) {
        throw new Error(`Duplicate category code: ${cat.code}`);
      }
      codes.add(cat.code);

      const set: Record<string, unknown> = {
        name: cat.nameEn,
        groupCode: group.id,
        groupName: group.nameEn,
        isActive: true,
        sortOrder: order,
      };
      // Only write translations when present, so re-seeding never blanks them.
      if (cat.nameDari) set.nameDari = cat.nameDari;
      if (cat.namePashto) set.namePashto = cat.namePashto;

      const existing = await coll.findOne({ categoryId: cat.code });
      if (DRY_RUN) {
        console.log(
          `  [DRY] ${existing ? "update" : "insert"} ${cat.code} — ${cat.nameEn}`,
        );
        upserted++;
      } else {
        await coll.updateOne(
          { categoryId: cat.code },
          { $set: set },
          { upsert: true },
        );
        if (existing) unchanged++;
        else upserted++;
      }
      order++;
    }
  }

  console.log("\n=== Summary ===");
  console.log(
    JSON.stringify(
      {
        catalogCategories: TOTAL_CATEGORY_COUNT,
        groups: MEDICINE_CATEGORY_GROUPS.length,
        deleted,
        inserted: upserted,
        updated: unchanged,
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