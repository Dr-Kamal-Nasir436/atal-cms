// scripts/import-laboratory-catalog.ts
// CLI migration script: imports the laboratory price catalog + master catalog
// into the Laboratory module with rollback protection and a full audit report.
//
// Usage:
//   MONGODB_URI=mongodb://127.0.0.1:27017/zafaran-clinic npx tsx scripts/import-laboratory-catalog.ts \
//     --file /path/to/laboratory-templates-249-priced-tests-and-325-master-catalog.json \
//     --tenant default [--actor <userId>] [--dry-run]
//
// Safety:
//   - Never overwrites existing production records (no deleteMany on live data).
//   - On failure, only records inserted by this run are rolled back.
//   - Writes an audit log AppSetting entry per run.

import { importCatalog } from "../lib/lab/catalog-import";

async function main() {
  const args = process.argv.slice(2);
  const opts: { file?: string; actor?: string; tenant?: string; dryRun?: boolean } = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--file" && args[i + 1]) opts.file = args[++i];
    else if (a === "--actor" && args[i + 1]) opts.actor = args[++i];
    else if (a === "--tenant" && args[i + 1]) opts.tenant = args[++i];
    else if (a === "--dry-run") opts.dryRun = true;
  }

  const jsonPath = opts.file || "/Users/macbookk/Downloads/laboratory-templates-249-priced-tests-and-325-master-catalog.json";

  console.log("=".repeat(70));
  console.log("LABORATORY CATALOG IMPORT (migration)");
  console.log("=".repeat(70));
  console.log("Source file:", jsonPath);
  console.log("Tenant:", opts.tenant || "default");
  console.log("Dry run:", opts.dryRun || false);
  console.log("-".repeat(70));

  try {
    const report = await importCatalog({
      jsonPath,
      actorId: opts.actor,
      tenantId: opts.tenant || "default",
      dryRun: !!opts.dryRun,
    });

    console.log("\nIMPORT REPORT");
    console.log("-".repeat(70));
    console.log("Run ID:", report.runId);
    console.log("Started:", report.startedAt);
    console.log("Completed:", report.completedAt);
    console.log("Actor:", report.actorId);
    console.log("Tenant:", report.tenantId);
    console.log("Dry run:", report.dryRun);
    console.log("Rolled back:", report.rolledBack);
    console.log("\nPriced templates (249):");
    console.log(`  total:   ${report.templates.total}`);
    console.log(`  imported:${report.templates.imported}`);
    console.log(`  matched: ${report.templates.matched} (existing, not overwritten)`);
    console.log(`  updated: ${report.templates.updated} (overwrite disabled)`);
    console.log(`  skipped: ${report.templates.skipped}`);
    console.log(`  failed:  ${report.templates.failed}`);
    console.log("\nMaster test catalog (325 reusable definitions):");
    console.log(`  total:   ${report.masterCatalog.total}`);
    console.log(`  imported:${report.masterCatalog.imported}`);
    console.log(`  matched: ${report.masterCatalog.matched}`);
    console.log(`  skipped: ${report.masterCatalog.skipped}`);
    console.log(`  failed:  ${report.masterCatalog.failed}`);
    console.log("\nPanels (grouped laboratory panels):");
    console.log(`  panel templates:      ${report.panels.panelTemplates}`);
    console.log(`  components linked:    ${report.panels.componentsLinked}`);
    console.log("\nCurrency:", report.currencyNote);
    if (report.errors.length > 0) {
      console.log("\nMessages / errors:");
      for (const e of report.errors) console.log("  -", e);
    }
    console.log("\nSample records:");
    for (const r of report.records.slice(0, 8)) {
      console.log(`  [${r.status}] ${r.templateCode || r.testCode} | ${r.testName} | ${r.reason}`);
    }
    console.log("\n=".repeat(70));
    console.log("IMPORT COMPLETE");
    console.log("=".repeat(70));
    process.exit(0);
  } catch (reportOrError: any) {
    const report = reportOrError.runId ? reportOrError : null;
    console.error("\nIMPORT FAILED");
    console.error("-".repeat(70));
    if (report) {
      console.error("Run ID:", report.runId);
      console.error("Rolled back:", report.rolledBack);
      for (const e of report.errors) console.error("  -", e);
    } else {
      console.error(reportOrError?.message || String(reportOrError));
    }
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
