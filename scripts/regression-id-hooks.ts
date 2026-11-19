// scripts/regression-id-hooks.ts
// Regression test for the Mongoose pre('save') -> pre('validate') ID-generation fix.
// Runs against an ISOLATED test database (zafaran-clinic-test) and never touches
// production data. Usage: npx tsx scripts/regression-id-hooks.ts
import mongoose from "mongoose";
// Register commonly-referenced models so populate()/ref resolution works.
import "../lib/models/Patient";
import "../lib/models/User";
import "../lib/models/Invoice";
import "../lib/models/Appointment";

const TEST_URI = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/zafaran-clinic-test";

const CASES: { name: string; mod: () => Promise<any>; exp: string; id: string | null }[] = [
  { name: "AdminExpense", mod: () => import("../lib/models/AdminExpense"), exp: "AdminExpense", id: "expenseId" },
  { name: "Admission", mod: () => import("../lib/models/Admission"), exp: "Admission", id: "admissionId" },
  { name: "AmbulanceService", mod: () => import("../lib/models/AmbulanceService"), exp: "AmbulanceService", id: "ambulanceId" },
  { name: "Appointment", mod: () => import("../lib/models/Appointment"), exp: "Appointment", id: "appointmentId" },
  { name: "Billing", mod: () => import("../lib/models/Billing"), exp: "Billing", id: "invoiceId" },
  { name: "CashAtHand", mod: () => import("../lib/models/CashAtHand"), exp: "CashAtHand", id: "transactionId" },
  { name: "CashAudit", mod: () => import("../lib/models/CashAudit"), exp: "CashAudit", id: "auditId" },
  { name: "CashFloat", mod: () => import("../lib/models/CashFloat"), exp: "CashFloat", id: "floatId" },
  { name: "CashReconciliation", mod: () => import("../lib/models/CashReconciliation"), exp: "CashReconciliation", id: "reconciliationId" },
  { name: "ClinicExpense", mod: () => import("../lib/models/ClinicExpense"), exp: "ClinicExpense", id: "expenseId" },
  { name: "DailyCashCollection", mod: () => import("../lib/models/DailyCashCollection"), exp: "DailyCashCollection", id: null },
  { name: "DailyExpense", mod: () => import("../lib/models/DailyExpense"), exp: "DailyExpense", id: "expenseId" },
  { name: "DischargeCard", mod: () => import("../lib/models/DischargeCard"), exp: "DischargeCard", id: "dischargeId" },
  { name: "DiscountRequest", mod: () => import("../lib/models/DiscountRequest"), exp: "DiscountRequest", id: "discountId" },
  { name: "EmergencyService", mod: () => import("../lib/models/EmergencyService"), exp: "EmergencyService", id: "emergencyId" },
  { name: "EndoscopyService", mod: () => import("../lib/models/EndoscopyService"), exp: "EndoscopyService", id: "endoscopyId" },
  { name: "INDOService", mod: () => import("../lib/models/INDOService"), exp: "INDOService", id: "indoId" },
  { name: "Invoice", mod: () => import("../lib/models/Invoice"), exp: "Invoice", id: "invoiceId" },
  { name: "LabConsumption", mod: () => import("../lib/models/LabConsumption"), exp: "LabConsumption", id: "consumptionId" },
  { name: "LabProduct", mod: () => import("../lib/models/LabProduct"), exp: "LabProduct", id: "productCode" },
  { name: "LabPurchaseOrder", mod: () => import("../lib/models/LabPurchaseOrder"), exp: "LabPurchaseOrder", id: "orderId" },
  { name: "LabStockMovement", mod: () => import("../lib/models/LabStockMovement"), exp: "LabStockMovement", id: "movementId" },
  { name: "LabTest", mod: () => import("../lib/models/LabTest"), exp: "LabTest", id: "testId" },
  { name: "LaboratoryService", mod: () => import("../lib/models/LaboratoryService"), exp: "LaboratoryService", id: "labTestId" },
  { name: "LithotripsyService", mod: () => import("../lib/models/LithotripsyService"), exp: "LithotripsyService", id: "lithotripsyId" },
  { name: "MedicalRecord", mod: () => import("../lib/models/MedicalRecord"), exp: "MedicalRecord", id: "recordId" },
  { name: "OPDService", mod: () => import("../lib/models/OPDService"), exp: "OPDService", id: "opdId" },
  { name: "OTService", mod: () => import("../lib/models/OTService"), exp: "OTService", id: "otBookingId" },
  { name: "Payment", mod: () => import("../lib/models/Payment"), exp: "Payment", id: "paymentId" },
  { name: "PharmacyService", mod: () => import("../lib/models/PharmacyService"), exp: "PharmacyService", id: "dispensingId" },
  { name: "RadiologyExam", mod: () => import("../lib/models/RadiologyExam"), exp: "RadiologyExam", id: "examId" },
  { name: "ReceptionExpense", mod: () => import("../lib/models/ReceptionExpense"), exp: "ReceptionExpense", id: "expenseId" },
  { name: "SalaryAdvance", mod: () => import("../lib/models/SalaryAdvance"), exp: "SalaryAdvance", id: "advanceId" },
  { name: "ServiceDepartment", mod: () => import("../lib/models/ServiceDepartment"), exp: "ServiceDepartment", id: "departmentId" },
  { name: "TestResult", mod: () => import("../lib/models/TestResult"), exp: "TestResult", id: "resultId" },
  { name: "Warehouse", mod: () => import("../lib/models/Warehouse"), exp: "Warehouse", id: "warehouseId" },
];

function buildValue(st: any, required: boolean): any {
  if (!st) return undefined;
  if (st.instance === "Array") {
    if (st.schema) {
      const sub = buildDoc(st.schema, new Set());
      return (Object.keys(sub).length || required) ? [sub] : [];
    }
    if (required) return [1];
    return [];
  }
  if (st.schema) return buildDoc(st.schema, new Set());
  switch (st.instance) {
    case "String":
      return st.enumValues && st.enumValues.length ? st.enumValues[0] : "Test";
    case "Number":
      return 1;
    case "Date":
      return new Date();
    case "Boolean":
      return true;
    case "ObjectId":
      return new mongoose.Types.ObjectId();
    case "Mixed":
      return "Test";
    default:
      return undefined;
  }
}

function buildDoc(schema: any, skip: Set<string>): any {
  const obj: any = {};
  for (const key of Object.keys(schema.paths)) {
    if (key.startsWith("_")) continue;
    if (skip.has(key)) continue;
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

let pass = 0, fail = 0;
const failures: string[] = [];
function ok(name: string, cond: boolean, extra = "") {
  if (cond) pass++;
  else { fail++; failures.push(`${name} ${extra}`); console.log(`FAIL ${name} ${extra}`); }
}

async function main() {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase();

  for (const c of CASES) {
    try {
      const mod: any = await c.mod();
      const Model = mod[c.exp];
      if (!Model) { ok(c.name, false, "(no export)"); continue; }

      const skip = new Set<string>();
      if (c.id) skip.add(c.id);
      const data = buildDoc(Model.schema, skip);

      // 1. Create
      const doc = new Model(data);
      await doc.save();

      // 2. ID generated?
      if (c.id) ok(`${c.name}.idGenerated`, !!(doc as any)[c.id], `(id=${(doc as any)[c.id]})`);
      else ok(`${c.name}.saved`, !!doc._id);

      // 3. Reload (populates may need ref models; ignore populate errors by catching)
      let reloaded: any = null;
      try { reloaded = await Model.findById(doc._id); } catch { /* populate ref missing */ }
      ok(`${c.name}.reload`, !!reloaded);

      const id1 = c.id ? (doc as any)[c.id] : null;

      // 4. Update non-ID field, re-save -> ID stable
      if (Model.schema.path("notes")) (doc as any).notes = "updated";
      else (doc as any).remark = "updated";
      await doc.save();
      if (c.id) ok(`${c.name}.idStable`, id1 === (doc as any)[c.id], `(${id1} -> ${(doc as any)[c.id]})`);

      // 5. Invalid data rejected: omit a required, non-default, non-id field
      const reqs: string[] = Model.schema.requiredPaths(false).filter((p: string) => !p.includes(".") && p !== c.id);
      let rejected = false;
      let tried = 0;
      for (const p of reqs) {
        const st = Model.schema.path(p);
        if (st.options && st.options.default !== undefined) continue;
        tried++;
        const bad = { ...data };
        delete bad[p];
        try { await new Model(bad).save(); } catch { rejected = true; break; }
      }
      if (tried === 0) ok(`${c.name}.invalidRejected`, true, "(no enforceable field)");
      else ok(`${c.name}.invalidRejected`, rejected);

      await Model.deleteMany({ _id: doc._id });
    } catch (e: any) {
      ok(c.name, false, `(${e.message})`);
    }
  }

  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  if (failures.length) { console.log("FAILURES:"); failures.forEach((f) => console.log("  - " + f)); }
  process.exit(fail > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });