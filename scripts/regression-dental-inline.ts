// scripts/regression-dental-inline.ts
// Tests the inline (duplicate) service models defined in DentalService.ts to
// confirm their required IDs are generated before validation.
// Usage: npx tsx scripts/regression-dental-inline.ts
import mongoose from "mongoose";
import "../lib/models/Patient";
import "../lib/models/User";
import { EmergencyService, OpdService, LaboratoryService, OTService } from "../lib/models/DentalService";

const TEST_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic-test";

function buildValue(st: any, required: boolean): any {
  if (!st) return undefined;
  if (st.instance === "Array") {
    if (st.schema) { const sub = buildDoc(st.schema, new Set()); return (Object.keys(sub).length || required) ? [sub] : []; }
    if (required) return [1];
    return [];
  }
  if (st.schema) return buildDoc(st.schema, new Set());
  switch (st.instance) {
    case "String": return st.enumValues && st.enumValues.length ? st.enumValues[0] : "Test";
    case "Number": return 1;
    case "Date": return new Date();
    case "Boolean": return true;
    case "ObjectId": return new mongoose.Types.ObjectId();
    case "Mixed": return "Test";
    default: return undefined;
  }
}
function buildDoc(schema: any, skip: Set<string>): any {
  const obj: any = {};
  for (const key of Object.keys(schema.paths)) {
    if (key.startsWith("_") || skip.has(key)) continue;
    const st = schema.paths[key];
    if (!st || st.instance === "Virtual") continue;
    const hasReqChildren = !!(st.schema && st.schema.requiredPaths && st.schema.requiredPaths(false).length);
    const required = !!st.isRequired || hasReqChildren;
    const v = buildValue(st, required);
    if (v === undefined) continue;
    if (required || (Array.isArray(v) && v.length)) obj[key] = v;
  }
  return obj;
}

const CASES = [
  { name: "DentalService.EmergencyService", Model: EmergencyService, id: "emergencyId" },
  { name: "DentalService.OpdService", Model: OpdService, id: "opdId" },
  { name: "DentalService.LaboratoryService", Model: LaboratoryService, id: "serviceId" },
  { name: "DentalService.OTService", Model: OTService, id: "otId" },
];

let pass = 0, fail = 0;
function ok(n: string, c: boolean, e = "") { if (c) pass++; else { fail++; console.log(`FAIL ${n} ${e}`); } }

async function main() {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase();
  for (const c of CASES) {
    try {
      const skip = new Set<string>([c.id]);
      const data = buildDoc(c.Model.schema, skip);
      const doc = new c.Model(data);
      await doc.save();
      const id1 = (doc as any)[c.id];
      ok(`${c.name}.idGenerated`, !!id1, `(id=${id1})`);
      (doc as any).notes = "updated";
      await doc.save();
      ok(`${c.name}.idStable`, id1 === (doc as any)[c.id], `(${id1} -> ${(doc as any)[c.id]})`);
      await c.Model.deleteMany({ _id: doc._id });
    } catch (e: any) {
      ok(c.name, false, `(${e.message})`);
    }
  }
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });