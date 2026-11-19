// scripts/seed-generic-medicines.ts
// Idempotently seeds the Generic Medicine catalog (INN-based) plus combination
// ingredients. Each generic is upserted by its stable `genericId` (code).
//
// Usage:
//   npx tsx scripts/seed-generic-medicines.ts --dry-run
//   npx tsx scripts/seed-generic-medicines.ts
import { config as loadEnv } from "dotenv";
import mongoose from "mongoose";

loadEnv({ path: ".env.local" });

import {
  GENERIC_MEDICINE_GROUPS,
  TOTAL_GENERIC_COUNT,
} from "../lib/data/generic-medicines";

const DRY_RUN = process.argv.includes("--dry-run");
const URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic";

async function main() {
  await mongoose.connect(URI, { serverSelectionTimeoutMS: 5000 });
  console.log(
    `Connected to "${mongoose.connection.name}". ${DRY_RUN ? "DRY RUN" : "APPLYING"}`,
  );

  const genericColl = mongoose.connection.collection("genericmedicines");
  const ingredientColl = mongoose.connection.collection("genericmedicineingredients");

  let order = 0;
  let upserted = 0;
  let ingredientsUpserted = 0;
  const seen = new Set<string>();

  for (const group of GENERIC_MEDICINE_GROUPS) {
    for (const med of group.medicines) {
      if (seen.has(med.code)) {
        // Same generic may appear in multiple groups; skip duplicate to keep one record.
        continue;
      }
      seen.add(med.code);

      const set: Record<string, unknown> = {
        genericId: med.code,
        name: med.name,
        alternativeNames: med.alternativeNames || [],
        isActive: true,
        sortOrder: order,
      };
      if (med.nameDari) set.nameDari = med.nameDari;
      if (med.namePashto) set.namePashto = med.namePashto;

      if (DRY_RUN) {
        console.log(`  [DRY] generic ${med.code} — ${med.name}`);
      } else {
        await genericColl.updateOne(
          { genericId: med.code },
          { $set: set },
          { upsert: true },
        );
      }
      upserted++;

      // Ingredients (only for combinations)
      if (med.ingredients && med.ingredients.length > 0) {
        if (DRY_RUN) {
          console.log(
            `    [DRY] ${med.ingredients.length} ingredient(s): ${med.ingredients.map((i) => i.name).join(", ")}`,
          );
        } else {
          const doc = await genericColl.findOne({ genericId: med.code });
          if (doc) {
            for (const ing of med.ingredients) {
              const ingSet: Record<string, unknown> = {
                genericMedicine: doc._id,
                name: ing.name,
                role: med.ingredients!.length > 1 ? "combination" : "active",
              };
              if (ing.strength) ingSet.strength = ing.strength;
              await ingredientColl.updateOne(
                { genericMedicine: doc._id, name: ing.name },
                { $set: ingSet },
                { upsert: true },
              );
              ingredientsUpserted++;
            }
          }
        }
      }

      order++;
    }
  }

  console.log("\n=== Summary ===");
  console.log(
    JSON.stringify(
      {
        catalogGenerics: TOTAL_GENERIC_COUNT,
        groups: GENERIC_MEDICINE_GROUPS.length,
        generics: upserted,
        ingredientRows: ingredientsUpserted,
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