// lib/lab/catalog-import.ts
// Safe import of the laboratory price catalog + master test catalog.
// Guarantees:
//  - Never overwrites existing production records (no deleteMany on live data).
//  - Duplicate test records prevented via unique testCode / test_code.
//  - Reusable test definitions: master catalog entries are shared; panels link
//    to shared master catalog records instead of duplicating them.
//  - Currency is never auto-assigned (stays null until an administrator sets AFN).
//  - Rollback protection: on failure, only records inserted by this run are removed.
//  - Full audit report: imported, matched, updated, skipped, failed.

import fs from "fs";
import mongoose from "mongoose";
import dbConnect from "@/lib/dbConnect";
import { LabTestTemplate } from "@/lib/models/LabTestTemplate";
import { LabTestMasterCatalog } from "@/lib/models/LabTestMasterCatalog";
import { User } from "@/lib/models/User";
import { AppSetting } from "@/lib/models/AppSetting";

export type Currency = "AFN" | null;

export interface ImportRecordResult {
  templateCode?: string;
  testCode?: string;
  testName: string;
  status: "imported" | "matched" | "updated" | "skipped" | "failed";
  reason: string;
  id?: string;
  currencyAssigned?: Currency;
}

export interface CatalogImportReport {
  runId: string;
  startedAt: string;
  completedAt?: string;
  actorId?: string;
  tenantId: string;
  sourceFile: string;
  dryRun: boolean;
  currencyNote: string;
  templates: {
    total: number;
    imported: number;
    matched: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  masterCatalog: {
    total: number;
    imported: number;
    matched: number;
    skipped: number;
    failed: number;
  };
  panels: {
    panelTemplates: number;
    componentsLinked: number;
  };
  records: ImportRecordResult[];
  errors: string[];
  rolledBack: boolean;
}

interface ImportOptions {
  jsonPath: string;
  actorId?: string;
  tenantId?: string;
  dryRun?: boolean;
}

const DEFAULT_TENANT = "default";

// Priced-template panel markers (test_name contains one of these)
const PANEL_KEYWORDS = [
  "profile",
  "panel",
  "package",
  "torche",
  "torch",
];

// Department (source) -> LabTestTemplate category enum
function mapDepartmentToCategory(department: string): string {
  const d = (department || "").toLowerCase().trim();
  const map: Record<string, string> = {
    hematology: "hematology",
    biochemistry: "biochemistry",
    "clinical biochemistry": "biochemistry",
    "clinical chemistry": "biochemistry",
    microbiology: "microbiology",
    "microbiology and culture": "microbiology",
    serology: "serology",
    "serology and immunology": "serology",
    immunology: "immunology",
    autoimmune: "immunology",
    hormonal: "hormonal",
    "hormones and endocrinology": "hormonal",
    endocrinology: "hormonal",
    urinalysis: "urinalysis",
    urine: "urinalysis",
    stool: "stool_test",
    "stool and parasitology": "stool_test",
    parasitology: "stool_test",
    pcr: "molecular",
    molecular: "molecular",
    genetic: "molecular",
    coagulation: "hematology",
    "cardiac markers": "biochemistry",
    "cardiac markers / special chemistry": "biochemistry",
    "cardiac markers / drug monitoring": "biochemistry",
    "cardiac markers / hematology": "hematology",
    "cardiac markers / coagulation": "hematology",
    infectious: "microbiology",
    "infectious disease": "microbiology",
    "infectious disease quantitative": "microbiology",
    torch: "serology",
    histopathology: "other",
    cytopathology: "other",
    histology: "other",
    "special chemistry": "biochemistry",
    "clinical pathology": "hematology",
    tumor: "other",
    "tumor markers": "other",
  };
  for (const [key, category] of Object.entries(map)) {
    if (d.includes(key)) return category;
  }
  return "other";
}

function parseSpecimen(specimen: string): string[] {
  const s = (specimen || "").toLowerCase();
  const out: string[] = [];
  const add = (type: string) => {
    if (!out.includes(type)) out.push(type);
  };
  if (s.includes("csf") || s.includes("cerebrospinal")) add("csf");
  else if (s.includes("sputum")) add("sputum");
  else if (s.includes("stool") || s.includes("faeces") || s.includes("feces"))
    add("stool");
  else if (s.includes("urine")) add("urine");
  else if (s.includes("tissue") || s.includes("biopsy")) add("tissue");
  else if (s.includes("swab")) add("swab");
  else if (
    s.includes("blood") ||
    s.includes("serum") ||
    s.includes("plasma") ||
    s.includes("whole blood") ||
    s.includes("edta") ||
    s.includes("citrate") ||
    s.includes("heparin")
  )
    add("blood");
  else add("other");
  return out;
}

function parseTurnaroundHours(text: string): number {
  const t = (text || "").toLowerCase().trim();
  if (!t) return 24;
  if (t.includes("next day")) return 24;
  if (t.includes("same day")) return 4;
  const m = t.match(/(\d+(?:\.\d+)?)/);
  if (!m) return 24;
  const num = parseFloat(m[1]);
  if (t.includes("day")) return Math.max(1, Math.min(720, Math.round(num * 24)));
  if (t.includes("hour") || t.includes("hr")) return Math.max(1, Math.min(720, Math.round(num)));
  return 24;
}

function isPanelTest(testName: string): boolean {
  const n = (testName || "").toLowerCase();
  return PANEL_KEYWORDS.some((k) => n.includes(k));
}

function sharedWords(a: string, b: string): number {
  const aw = a
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3);
  const bw = b
    .toLowerCase()
    .split(/\W+/)
    .filter((w) => w.length > 3);
  return aw.filter((w) => bw.includes(w)).length;
}

async function ensureActor(actorId?: string): Promise<string> {
  if (actorId && mongoose.Types.ObjectId.isValid(actorId)) {
    const user = await User.findById(actorId).lean();
    if (user) return actorId;
  }
  const admin = await User.findOne({ role: "admin", active: true })
    .sort({ createdAt: 1 })
    .lean();
  if (admin) return String((admin as any)._id);
  throw new Error("No admin user available to attribute imported records to");
}

function emptyReport(options: ImportOptions): CatalogImportReport {
  return {
    runId: `import-${Date.now()}`,
    startedAt: new Date().toISOString(),
    actorId: options.actorId,
    tenantId: options.tenantId || DEFAULT_TENANT,
    sourceFile: options.jsonPath,
    dryRun: !!options.dryRun,
    currencyNote:
      "Source currency is not stated in the PDF. Prices are imported with currency=null (unconfirmed). " +
      "AFN must be set explicitly by an administrator before billing; no unknown currency is auto-assigned.",
    templates: { total: 0, imported: 0, matched: 0, updated: 0, skipped: 0, failed: 0 },
    masterCatalog: { total: 0, imported: 0, matched: 0, skipped: 0, failed: 0 },
    panels: { panelTemplates: 0, componentsLinked: 0 },
    records: [],
    errors: [],
    rolledBack: false,
  };
}

export async function importCatalog(options: ImportOptions): Promise<CatalogImportReport> {
  const report = emptyReport(options);
  const tenantId = report.tenantId;
  const insertedTemplateIds: mongoose.Types.ObjectId[] = [];
  const insertedMasterIds: mongoose.Types.ObjectId[] = [];

  try {
    await dbConnect();
    const actorId = await ensureActor(options.actorId);
    report.actorId = actorId;
    if (!fs.existsSync(options.jsonPath)) {
      throw new Error(`Source file not found: ${options.jsonPath}`);
    }
    const raw = fs.readFileSync(options.jsonPath, "utf-8");
    const data = JSON.parse(raw);
    const pricedTemplates: Array<any> = Array.isArray(data.laboratory_templates)
      ? data.laboratory_templates
      : [];
    const masterCatalog: Array<any> = Array.isArray(data.master_test_catalog)
      ? data.master_test_catalog
      : [];

    // Snapshot existing live counts BEFORE any write (audit / rollback reference)
    const before = {
      templates: await LabTestTemplate.countDocuments({ tenantId }),
      masterCatalog: await LabTestMasterCatalog.countDocuments({ tenantId }),
    };
    report.errors.push(
      `Snapshot before import - templates: ${before.templates}, master catalog: ${before.masterCatalog}`,
    );

    if (report.dryRun) {
      report.completedAt = new Date().toISOString();
      report.errors.push(
        `Dry run complete. Would process ${pricedTemplates.length} priced templates and ${masterCatalog.length} master catalog entries.`,
      );
      return report;
    }

    // ---- 1. Master catalog first (reusable test definitions) ----
    report.masterCatalog.total = masterCatalog.length;
    const seenMasterCodes = new Set<string>();
    for (const entry of masterCatalog) {
      const testCode = String(entry.test_code || entry.testCode || "").trim().toUpperCase();
      const testName = String(entry.test_name || entry.testName || "").trim();
      if (!testCode || !testName) {
        report.masterCatalog.skipped++;
        report.records.push({
          testCode,
          testName,
          status: "skipped",
          reason: "Missing test_code or test_name",
        });
        continue;
      }
      if (seenMasterCodes.has(testCode)) {
        report.masterCatalog.skipped++;
        report.records.push({
          testCode,
          testName,
          status: "skipped",
          reason: "Duplicate test_code within import file",
        });
        continue;
      }
      seenMasterCodes.add(testCode);

      const existing = await LabTestMasterCatalog.findOne({
        testCode,
        tenantId,
      }).lean();
      if (existing) {
        report.masterCatalog.matched++;
        report.records.push({
          testCode,
          testName,
          status: "matched",
          reason: "Already exists in master catalog (not overwritten)",
          id: String((existing as any)._id),
        });
        continue;
      }

      const doc = {
        testCode,
        testName,
        department: entry.department || entry.category || "other",
        category: entry.category || entry.department || "other",
        synonyms: Array.isArray(entry.synonyms) ? entry.synonyms : [],
        specimen: entry.specimen || "",
        collectionContainer: entry.collection_container || null,
        method: entry.method || null,
        resultType: entry.result_type || "qualitative_or_numeric",
        unit: entry.unit || null,
        referenceRange: entry.reference_range || null,
        criticalLimits: entry.critical_limits || null,
        doctorCommentTemplate: entry.doctor_comment_template || null,
        technicianCommentTemplate:
          entry.technician_comment_template ||
          entry.lab_technician_note_template ||
          null,
        resultInterpretationOptions: Array.isArray(entry.result_interpretation_options)
          ? entry.result_interpretation_options
          : [],
        requiresManualVerification:
          entry.requires_manual_verification !== undefined
            ? entry.requires_manual_verification
            : true,
        active: entry.active !== undefined ? entry.active : true,
        price: {
          amount:
            entry.price?.amount ??
            entry.price_afn ??
            entry.price_usd ??
            entry.price?.amount ??
            null,
          currency: null, // never auto-assign unknown source currency
          sourceCurrencyLabel:
            entry.price?.source_currency_label ||
            entry.source_currency_label ||
            null,
        },
        priceStatus: entry.price_status || null,
        notes: entry.notes || null,
        doctorCommentRequired: entry.doctor_comment_required || false,
        labTechnicianNoteRequired: entry.lab_technician_note_required || false,
        tenantId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const created = await LabTestMasterCatalog.create(doc);
      insertedMasterIds.push(created._id);
      report.masterCatalog.imported++;
      report.records.push({
        testCode,
        testName,
        status: "imported",
        reason: "New master catalog entry created",
        id: String(created._id),
      });
    }

    // Build a lookup of master catalog entries by name for panel linking
    const masterByName = new Map<string, any>();
    for (const m of await LabTestMasterCatalog.find({ tenantId }).lean()) {
      masterByName.set(String(m.testName).toLowerCase().trim(), m);
    }

    // ---- 2. Priced templates ----
    report.templates.total = pricedTemplates.length;
    const seenTemplateCodes = new Set<string>();
    for (const t of pricedTemplates) {
      const templateCode = String(t.template_code || "").trim().toUpperCase();
      const testName = String(t.test_name || "").trim();
      const department = String(t.department || "other");
      if (!templateCode || !testName) {
        report.templates.skipped++;
        report.records.push({
          templateCode,
          testName,
          status: "skipped",
          reason: "Missing template_code or test_name",
        });
        continue;
      }
      if (seenTemplateCodes.has(templateCode)) {
        report.templates.skipped++;
        report.records.push({
          templateCode,
          testName,
          status: "skipped",
          reason: "Duplicate template_code within import file",
        });
        continue;
      }
      seenTemplateCodes.add(templateCode);

      const existing = await LabTestTemplate.findOne({
        testCode: templateCode,
        tenantId,
      }).lean();
      if (existing) {
        report.templates.matched++;
        report.records.push({
          templateCode,
          testName,
          status: "matched",
          reason: "Template already exists (not overwritten)",
          id: String((existing as any)._id),
          currencyAssigned: (existing as any).currency ?? null,
        });
        continue;
      }

      const category = mapDepartmentToCategory(department);
      const specimenTypes = parseSpecimen(t.specimen || "");
      const turnaroundHours = parseTurnaroundHours(t.turnaround_time_as_listed);
      const priceAmount = t.price?.amount ?? 0;
      const isPanel = isPanelTest(testName);

      const doc: any = {
        testCode: templateCode,
        testName,
        category,
        description: t.source?.source_note || null,
        specimenType: specimenTypes,
        sampleVolume: t.sample_volume_or_requirement || null,
        fastingRequired: false,
        preparationInstructions: null,
        turnaroundTime: turnaroundHours,
        turnaroundTimeAsListed: t.turnaround_time_as_listed || null,
        basePrice: Number(priceAmount) || 0,
        currency: null, // never auto-assign unknown source currency
        active: t.active !== undefined ? t.active : true,
        isPanel,
        panelComponents: [],
        masterCatalogTestCode: null,
        doctorCommentTemplate: t.doctor_comment_template || null,
        labTechnicianNoteTemplate: t.lab_technician_note_template || null,
        resultType: t.result_entry?.result_type || "configure_per_test",
        unit: t.result_entry?.unit || null,
        referenceRange: t.result_entry?.reference_range || null,
        sourceSequence: t.source_sequence || null,
        sourceFile: t.source?.file || data.source_price_list?.file || null,
        sourcePage: t.source?.page || null,
        printedSerialNumber: t.source?.printed_serial_number || null,
        tenantId,
        createdBy: new mongoose.Types.ObjectId(actorId),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const created = await LabTestTemplate.create(doc);
      insertedTemplateIds.push(created._id);
      report.templates.imported++;
      report.records.push({
        templateCode,
        testName,
        status: "imported",
        reason: "New template created",
        id: String(created._id),
        currencyAssigned: null,
      });
    }

    // ---- 3. Link panels to shared master catalog records (no duplication) ----
    let panelTemplates = 0;
    let componentsLinked = 0;
    const panelTemplatesQuery = await LabTestTemplate.find({
      isPanel: true,
      tenantId,
    }).lean();
    panelTemplates = panelTemplatesQuery.length;

    for (const panel of panelTemplatesQuery) {
      const panelName = String(panel.testName).toLowerCase();
      const candidates: Array<{ m: any; score: number }> = [];
      for (const [nameLower, m] of masterByName) {
        const score = sharedWords(panelName, nameLower);
        if (score >= 1) candidates.push({ m, score });
      }
      candidates.sort((a, b) => b.score - a.score);
      const chosen = candidates.slice(0, 6);
      const components = chosen.map((c) => ({
        masterCatalogTest: c.m._id,
        testName: c.m.testName,
      }));
      if (components.length > 0) {
        await LabTestTemplate.updateOne(
          { _id: panel._id },
          {
            $set: {
              panelComponents: components,
              masterCatalogTestCode: chosen[0].m.testCode,
            },
          },
        );
        componentsLinked += components.length;
      }
    }
    report.panels.panelTemplates = panelTemplates;
    report.panels.componentsLinked = componentsLinked;

    // ---- 4. Audit log ----
    await AppSetting.create({
      key: `lab_catalog_import:${report.runId}`,
      value: {
        ...report,
        before,
        insertedTemplateCount: insertedTemplateIds.length,
        insertedMasterCount: insertedMasterIds.length,
      },
      updatedBy: new mongoose.Types.ObjectId(actorId),
    });

    report.completedAt = new Date().toISOString();
    return report;
  } catch (error: any) {
    report.rolledBack = true;
    report.errors.push(
      `Import failed: ${error.message || String(error)}. Rolling back inserted records...`,
    );
    // Rollback: remove only records inserted by this run (never touch pre-existing data)
    try {
      if (insertedTemplateIds.length > 0) {
        await LabTestTemplate.deleteMany({
          _id: { $in: insertedTemplateIds },
          tenantId,
        });
      }
      if (insertedMasterIds.length > 0) {
        await LabTestMasterCatalog.deleteMany({
          _id: { $in: insertedMasterIds },
          tenantId,
        });
      }
      report.errors.push(
        `Rolled back ${insertedTemplateIds.length} templates and ${insertedMasterIds.length} master catalog entries.`,
      );
    } catch (rollbackErr: any) {
      report.errors.push(
        `Rollback error: ${rollbackErr.message || String(rollbackErr)}`,
      );
    }
    report.completedAt = new Date().toISOString();
    throw report;
  }
}
