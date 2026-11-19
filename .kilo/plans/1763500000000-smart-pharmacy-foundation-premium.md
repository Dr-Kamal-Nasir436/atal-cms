# Smart Pharmacy — Foundation + Premium UI Implementation Plan

## Goal
Deliver a **production-ready** pharmacy module on the existing Next.js 16 + Mongoose + shadcn/ui codebase:
1. **Foundation**: remove Category + Manufacturer from all medicine workflows (keep DB columns/records), and build a relational **Generic Medicine Catalog** with a verified seed.
2. **Premium UI**: global emerald theme, restructured sidebar, redesigned dashboard/tables/POS, plus functional bug fixes on the pages being redesigned.
3. **Full i18n + RTL**: `next-intl` with `app/[locale]/` routing, English/Dari/Pashto, correct RTL.

## Decisions locked (from user)
- Scope = **Foundation + Premium UI** (not the full 12-phase ERP).
- **Full i18n + RTL now**, using `next-intl` with `[locale]` routing.
- **Global emerald theme** (affects whole clinic app).
- **Full data model now**: `DosageForm`, `MedicineUnit`, `MedicinePackageConversion`.
- **Fix functional bugs on every redesigned page** (not visual-only).
- **Defer** decimal-safe money refactor (`lib/money.ts` adoption).
- Preserve historical DB data: keep `Medicine.category` / `Medicine.manufacturer` columns; only remove from UI/validation/creation flows.

## Constraints / Non-goals
- Do **not** drop DB columns or delete existing records.
- Do **not** introduce multi-tenancy or a new architecture.
- Do **not** auto-substitute prescribed products or generate dosing guidance.
- Money stays raw JS numbers this pass (documented limitation).
- No new heavy runtime deps beyond `next-intl`.

---

## Phase A — Remove Category & Manufacturer from workflows
Lowest risk, do first. Production has 140 categories but 0 medicines, so removal is safe.

- **API** `app/api/pharmacy/medicines/route.ts`
  - Remove `category` from `medicineSchema` (line 13), remove `MedicineCategory` import, remove the category-existence check (163–172), remove `category` from `Medicine.create` (187–188), and drop `category` GET filter/`populate("category")` (73, 88–90, 109).
  - Remove `manufacturer` from schema (line 32).
- **API** `app/api/pharmacy/medicines/[id]/route.ts` — remove `category`/`manufacturer` handling (14, 35, 146–150, 173–174, 180).
- **API** `app/api/pharmacy/medicines/search/route.ts:45` — remove `manufacturer`/`category` from projection.
- **API** `app/api/pharmacy/inventory/route.ts` (30, 57–58) + `inventory/low-stock/route.ts` (23, 32–33, 54–70, 123) — remove category filter/`populate`.
- **API** `app/api/pharmacy/reports/route.ts` (286–294, 656–664) — remove "by category" grouping from profitability & stock-value reports (keep all other groupings).
- **UI** `app/pharmacy/medicines/page.tsx` — already stripped; verify no residual refs (only descriptive copy at line 301 mentions "categories" — reword to "medicines and pricing").
- **UI** `app/pharmacy/quick-stock/page.tsx` — remove `manufacturer` state (133), create payload (363), reset (393), and input (1270).
- **UI** `app/pharmacy/inventory/page.tsx` (15, 110, 148, 186–202, 456, 463–464) and `app/pharmacy/stock-alerts/page.tsx` (8, 48, 71, 123, 202) — remove `CategorySelect` filter/column.
- **Keep**: `MedicineCategory` model, `/api/pharmacy/categories`, `category-select.tsx`, `lib/data/medicine-categories.ts`, seed script (dormant; leave for historical data).

Validation: `npx tsc --noEmit`; `npm run lint`; create medicine without category/manufacturer; confirm no validation errors.

---

## Phase B — Data model additions
Add new models (register in `lib/models/index.ts`). Keep existing fields for backward compatibility.

- **`lib/models/GenericMedicine.ts`** — `genericId` (stable code, e.g. `PARACETAMOL`), `name` (INN), `nameDari?`, `namePashto?`, `alternativeNames: string[]`, `active` (bool), `sortOrder`. Text index on `name` + `alternativeNames`.
- **`lib/models/GenericMedicineIngredient.ts`** — `genericMedicine` (ref), `name`, `strength?`, `role` (`active`|`combination`), `sortOrder`. Compound index `{ genericMedicine, name }`.
- **`lib/models/GenericMedicineSynonym.ts`** — `genericMedicine` (ref), `synonym`, `lang?`. Index `{ synonym: 1 }` (case-insensitive collation).
- **`lib/models/DosageForm.ts`** — `code` (stable, e.g. `TABLET`), `nameEn`, `nameDari?`, `namePashto?`, `isActive`, `sortOrder`. Seed with the 26 forms from the prompt.
- **`lib/models/MedicineUnit.ts`** — `code` (`TABLET`, `STRIP`, `BOX`, `BOTTLE`, ...), `nameEn/Dari/Pashto`, `isBaseUnit` (bool), `isActive`.
- **`lib/models/MedicinePackageConversion.ts`** — `medicine` (ref), `fromUnit` (ref MedicineUnit), `toUnit` (ref MedicineUnit), `factor` (int, e.g. 1 Box = 10 Strips). Compound index `{ medicine, fromUnit }`. Used later for base-unit inventory math (model now, wire into quick-stock/inventory displays).
- **Medicine.ts** compatibility additions (all optional, keep existing fields):
  - `genericMedicine?: ObjectId ref "GenericMedicine"` (the relational link; keep `genericName` string for search/back-compat).
  - `dosageForm?: ObjectId ref "DosageForm"` (keep `form` string; add a `pre('validate')`/service sync so `form` mirrors the referenced form's English code).
  - `baseUnit?: ObjectId ref "MedicineUnit"` (keep `unit` string).
  - **Do not** make `category` required or remove it (stays `required: false`).

Validation: `npx tsc --noEmit` after each model.

---

## Phase C — Generic Medicine Catalog (seed + API + UI)
- **Data file** `lib/data/generic-medicines.ts` — the ~200 INN drugs from prompt §3.1, grouped by therapeutic area. Each entry: `{ code, name, nameDari?, namePashto?, alternativeNames?, synonyms?, ingredients: [{name, strength?}], dosageForms?: string[] }`. Dari/Pashto optional (fall back to English where uncertain). This is the bulk data-entry effort.
- **Seed script** `scripts/seed-generic-medicines.ts` — mirror `seed-medicine-categories.ts`: idempotent upsert by `genericId`, `--dry-run` / `--replace` flags, connect via `MONGODB_URI`, log inserted/updated. Also seed `DosageForm` + `MedicineUnit` (can be same script or `seed-pharmacy-reference.ts`).
- **API** `app/api/pharmacy/generics/route.ts` (GET list + `?search=` partial/INN/synonym) and `app/api/pharmacy/generics/[id]/route.ts` (GET detail with ingredients + synonyms; POST/PUT admin-only). Role-gate like medicines routes (`getTokenPayload`).
- **UI** `app/pharmacy/generics/page.tsx` — searchable catalog table (name, INN, ingredients, dosage forms, status), create/edit dialog (admin), Dari/Pashto fields. Uses the shared table + emerald theme.

Validation: run seed `--dry-run` then apply to a test DB; `tsc`, `lint`, `build`; create generic → create product linked to it.

---

## Phase D — Medicine registration + Quick Stock inline create
- **`app/pharmacy/medicines/page.tsx`** add/edit dialog:
  - Add **Generic Name** as a **searchable combobox** backed by `/api/pharmacy/generics` (reuse cmdk + Popover pattern from `category-select.tsx`, new `components/pharmacy/generic-medicine-select.tsx`). Selecting sets `genericMedicine` ref + displays INN. Allow free-text "unknown" (no hard block).
  - **Dosage Form**: searchable select backed by `DosageForm` (replaces the hardcoded `z.enum` list at lines 78–93 and the `<Select>` items). Keep the same options but sourced from the reference collection.
  - **Unit**: select backed by `MedicineUnit`; optional **package conversion** (e.g. Box→Strip→Tablet) using `MedicinePackageConversion`.
  - Keep Strength, Selling Price, Min Stock, Barcode, Description.
- **`app/pharmacy/quick-stock/page.tsx`** inline new-medicine dialog: add generic combobox + dosage-form select + unit; remove manufacturer (Phase A).
- Keep `Medicine.form`/`unit` strings synced with selected reference codes (service helper) so existing POS/stock code keeps working.

Validation: create branded product, generic-only product, combination product; verify search by generic/brand; `tsc`/`lint`/`build`.

---

## Phase E — Global emerald theme
- **`app/globals.css`** — change `:root` and `.dark` `--primary`, `--primary-foreground`, `--ring`, `--sidebar-primary`, and chart tokens to emerald/deep-green OKLCH (light: ~`oklch(0.55 0.14 160)`; dark: ~`oklch(0.7 0.15 162)`). Keep neutral/gold accents subtle.
- **`providers/ThemeProvider.tsx`** — either implement the `blue/glass/high-contrast` variable sets or remove those options from the toggle to avoid non-functional themes (recommend removing).
- Replace off-theme hardcoded palette colors on redesigned pharmacy pages with tokens (`bg-muted`, `text-muted-foreground`, `text-destructive`, emerald accents) — dashboard, inventory, suppliers, stock, POS, quick-stock, returns, reports.

Validation: visual check light/dark; `npm run build`.

---

## Phase F — Premium UI: nav restructure + dashboard + table/POS polish + bug fixes
- **`app/pharmacy/layout.tsx`** — rebuild sidebar into the grouped structure from prompt §18:
  - OVERVIEW: Dashboard
  - MEDICINES: Medicine Management, Generic Medicine Catalog (`/pharmacy/generics`), Smart Quick Entry (`/pharmacy/quick-stock`), Inventory, Batch & Expiry (`/pharmacy/inventory`)
  - OPERATIONS: POS, Prescriptions (`/pharmacy/select-prescription`), Dispensing (`/pharmacy/dispense`), Returns & Refunds
  - PURCHASING: Quick Stock In, Purchase Orders, Suppliers
  - FINANCE: Cashier Sessions, Financial Overview (`/pharmacy/reports`)
  - INSIGHTS: Stock Alerts, Reports, Analytics
  - ADMINISTRATION: Users & Permissions (link to existing admin), Settings, Audit Logs
  - Role-gate groups (admin/pharmacy_head) as today.
- **`app/pharmacy/dashboard/page.tsx`** — remove hardcoded fake trend %, use real comparisons or drop; align stat-card colors to tokens; deep-link quick actions.
- **Table/POS polish** across redesigned pages: consistent token colors, loading/empty/error states, replace `confirm()`/`prompt()` with AlertDialog/Dialog where touched, responsive checks.
- **Functional bug fixes on redesigned pages**:
  - Fix `/pharmacy` 404: add `app/pharmacy/page.tsx` redirect → `/pharmacy/dashboard`; fix stray `/pharmacy/settings` link (create a minimal settings page or remove link).
  - Purchase Orders: add line-item editor + wire "Receive Stock" (either implement `/pharmacy/purchase-orders/[id]` or route to quick-stock prefilled).
  - Edit-medicine data loss: `handleEdit` must populate real `unit/reorderLevel/taxRate/storageConditions` from the record (not defaults).
  - Currency symbols: standardize `AFN` on dispense-discharge, select-prescription, prescription history (replace `$`).
  - Dispense: send correct `dispensingStatus` (partial vs full); multi-batch allocation.
  - `editPrices` param: implement or remove.

Validation: manual pass of each redesigned page; `tsc`/`lint`/`build`.

---

## Phase G — Full i18n + RTL (next-intl, `[locale]` routing) — highest risk, do last
- Add `next-intl`; create `app/[locale]/layout.tsx` and move route groups (`pharmacy`, `doctor`, `lab`, `radiology`, `reception`, `admin`, `finance-manager`, `warehouse`, `dashboard`, `admissions`, `services`, `staff`, `login`, `unauthorized`) under `app/[locale]/`.
- `i18n/request.ts` + `messages/en.json`, `messages/fa.json` (Dari), `messages/ps.json` (Pashto). Locales: `en`, `fa`, `ps`; default `en`.
- Middleware: replace root `proxy.ts` with next-intl `middleware.ts` (or wrap `proxy` logic), update matcher, preserve auth/role gating and `x-user-*` header injection.
- Set `<html lang={locale} dir={isRtl ? "rtl" : "ltr"}>`; RTL via logical properties.
- Locale switcher in pharmacy header; all internal `Link`/`router.push` become locale-aware (`useLocale` + `Link` from `@/i18n/navigation`).
- Translate sidebar/nav + key headings + shared form labels first; medicine/product **identities** remain data (not translated keys).

Validation: `tsc`/`lint`/`build`; smoke-test every route HTTP 200 in all 3 locales; RTL visual check; re-run auth/login/refresh flows.

---

## Phase H — Verification
- `npx tsc --noEmit`
- `npm run lint` (changed files)
- `npm run build`
- Seed scripts: `npx tsx scripts/seed-pharmacy-reference.ts --dry-run` then apply to test DB; `scripts/seed-generic-medicines.ts --dry-run` then apply.
- Manual test matrix (subset of prompt §23 relevant to this scope):
  - No category/manufacturer fields anywhere; create medicine succeeds without them.
  - Generic catalog: create generic → create branded + generic-only + combination products; search by brand/generic/synonym.
  - Dosage form + unit + package conversion display correctly; base-unit math sane.
  - POS/sales/quick-stock still work (regression) and show emerald theme; currency symbols consistent.
  - Dashboard numbers are real (not hardcoded); quick actions deep-link.
  - i18n: switch en/fa/ps; RTL correct for fa/ps; login/refresh intact.
- Existing regression: run any `scripts/regression-*` / smoke scripts present.

---

## Risks
- **[locale] route move (Phase G)** is the single highest-risk change (touches every route, auth/proxy, all internal links). Mitigate: do it last, on a branch, with a full route smoke test and the ability to keep the previous working app until G passes.
- **DosageForm/Unit reference migration**: existing medicines have string `form`/`unit`. Keep strings synced via a helper; do not force-migrate. Package conversions are additive.
- **Generic seed data quality**: Dari/Pashto + INN correctness require human verification (prompt §22). Mark uncertain matches for review; never auto-substitute.
- **Removing category from reports** reduces one grouping dimension (accepted per prompt §2).
- **next-intl dependency + Node/Next compatibility** — verify version compatibility with Next 16 before adopting.

## Assumptions
- Locale codes: `en` / `fa` (Dari) / `ps` (Pashto).
- Production DB has 0 medicines (per prior plan), so category removal won't orphan product data.
- `Medicine.form`/`unit` strings remain the working source for POS/stock; reference collections are additive + synced.

## Open questions
- None blocking. If any locale-string translation is unavailable, fall back to English (fields optional) and flag for review.