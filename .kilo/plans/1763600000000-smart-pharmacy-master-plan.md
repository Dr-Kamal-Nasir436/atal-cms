# Smart Pharmacy — Master Implementation Plan (Completion from Current State)

## Context
This plan completes the "Smart Pharmacy & Drug Store Management System" master prompt on the existing
Next.js 16 + Mongoose + shadcn/ui standalone clinic app. It is grounded in the **current working-tree
state**, which already has substantial work applied in this session. The plan therefore focuses on
**finishing in-progress work and closing remaining gaps** to reach the prompt's acceptance criteria,
rather than re-doing finished phases.

### Decisions locked (from earlier Q&A)
- Scope = Foundation (remove category/manufacturer + generic catalog + full data model) + Premium UI.
- **Full i18n + RTL** using `next-intl` with `app/[locale]/` routing.
- **Global emerald theme** (whole clinic app).
- **Full data model**: DosageForm, MedicineUnit, MedicinePackageConversion (+ GenericMedicine trio).
- **Fix functional bugs on redesigned pages**.
- **Defer** decimal-safe money refactor (`lib/money.ts` adoption).
- Category/manufacturer: **removed from workflows** (kept in DB for history), per master prompt §2.

### Current state (already implemented this session)
- **Phase A (remove category/manufacturer)**: DONE in medicines/inventory/stock-alerts/quick-stock UI
  and medicines/inventory/low-stock API; reports "by category" switched to "by generic"/"by medicine".
  `Medicine` model still has `category` field (kept for history). Verified `tsc` clean earlier.
- **Phase B (models)**: `GenericMedicine`, `GenericMedicineIngredient`, `GenericMedicineSynonym`,
  `DosageForm`, `MedicineUnit`, `MedicinePackageConversion` created + registered in `lib/models/index.ts`;
  `Medicine` gained optional `genericMedicine`/`dosageForm`/`baseUnit`.
- **Phase C (catalog)**: `lib/data/generic-medicines.ts` (~200 INN drugs, grouped), `lib/data/pharmacy-reference.ts`
  (26 dosage forms + 11 units), `scripts/seed-generic-medicines.ts`, `scripts/seed-pharmacy-reference.ts`,
  `app/api/pharmacy/generics/route.ts` + `[id]/route.ts`, `app/pharmacy/generics/page.tsx`.
- **Phase D (registration)**: `components/pharmacy/generic-medicine-select.tsx`; medicines page form now has
  generic catalog select, dosage-form select (all 26), base-unit select; quick-stock inline create updated;
  `form` is now a free string (enum removed in model + zod); `handleEdit` data-loss fixed.
- **Phase E (theme)**: `app/globals.css` primary/ring/chart/sidebar → emerald OKLCH; `providers/ThemeProvider.tsx`
  pruned to light/dark.
- **Phase F (partial)**: pharmacy sidebar restructured into grouped nav (Overview/Medicines/Operations/Purchasing/
  Finance/Insights/Admin) in `app/pharmacy/layout.tsx` (desktop + mobile); dashboard fake trend % removed;
  `app/pharmacy/page.tsx` root redirect added (fixes 404s); `$`→`AFN` in dispense-discharge + select-prescription.
- **In progress / broken**: Purchase Orders line-item editor (UI added) leaves **2 type errors**.

### Immediate must-fix (in-progress, currently failing `tsc`)
1. `app/api/pharmacy/purchase-orders/[id]/route.ts:282` — `order.items.reduce((sum, i) => ...)` implicit `any`.
   Fix by typing the reducer (e.g. `reduce((sum: number, i: { totalCost: number }) => sum + i.totalCost, 0)`).
2. `app/pharmacy/purchase-orders/page.tsx:704` — references `m.strength` on `MedicineOption` (no such field).
   Either add `strength?: string` to `MedicineOption` + fetch select, or remove the reference.
3. Change PO "Receive Stock" button (currently routes to non-existent `/pharmacy/purchase-orders/[id]`) to
   `/pharmacy/quick-stock` (prefilled by supplier) OR implement a receive page using the existing
   `[id]` PUT receive branch (items with `itemId`).

---

## Remaining work by master-prompt phase

### Phase 2 — Remove category/manufacturer (verify, mostly done)
- Grep `app/pharmacy`, `app/api/pharmacy`, `components/pharmacy` for residual `category`/`manufacturer`
  (excluding dormant `MedicineCategory` model, `categories` API, `category-select.tsx`,
  `lib/data/medicine-categories.ts`, `seed-medicine-categories.ts`). Remove any remaining UI/validation.
- Confirm medicines POST/PUT never require category/manufacturer and coerce empty→undefined (done).

### Phase 3 — Generic catalog (verify + seed)
- Run `npx tsx scripts/seed-pharmacy-reference.ts --dry-run` then apply; `scripts/seed-generic-medicines.ts --dry-run` then apply (requires MongoDB — see Risks).
- Confirm idempotent upsert by `genericId`/`code`; combination ingredients seeded.

### Phase 4 — Relationships / strengths / dosage forms / combos
- Models + form wired. Add optional `strength` display in generics <-> products relationship view.
- `MedicinePackageConversion` model exists; optionally surface "1 Box = 10 Strips" in quick-stock/inventory
  (base-unit math). Lower priority; document as available-but-not-yet-wired.

### Phase 5 — Smart Medicine Registration (close gaps)
- Add **inline "add missing generic"** to `GenericMedicineSelect` (authorized roles): a "Create '<typed>'"
  item that POSTs `/api/pharmacy/generics` then selects it (prompt §3/§6).
- Add optional **Product Code** field to `Medicine` model + zod (medicines route, `[id]`, page schema/form).
- Ensure generic-only products (no brand) are allowed (name required; brand optional) — verify.

### Phase 6 — Smart Quick Entry & multi-item stock (verify)
- Confirm quick-stock grid: add row, dup, delete, totals, CSV import, Enter/Tab nav, inline supplier create,
  inline medicine create (with generic catalog). Fix any gaps; preserve form state.

### Phase 7 — Suppliers / purchases / batches / inventory
- Finish PO line-item editor (immediate fixes above) + receive-stock flow.
- Inventory: verify batch/expiry, FEFO at sale (already in POS), adjustments, low-stock endpoints (category removed).
- Add category-free stock valuation / movement views (reports already switched to generic/medicine).

### Phase 8 — POS & dispensing (bug fixes)
- Dispense: send correct `dispensingStatus` (partial vs full) and support multi-batch allocation.
- Remove/implement `editPrices` param from `select-prescription` (currently ignored by dispense).
- Standardize currency to `AFN` in dispense-discharge/select-prescription/PrescriptionHistory (partly done).
- Verify POS reuses same inventory source (it does) and FEFO allocation.

### Phase 9 — Returns / refunds / cashier (verify)
- Validate partial/full return quantity checks, refund approval gating, resellable vs damaged,
  cashier open/close with separate USD/AFN balances. Fix any surfaced bugs.

### Phase 10 — Financial integration / reports / analytics
- Reports already de-category-ized (by generic / by medicine). Verify gross/net profit, COGS, valuation,
  expiry, supplier balances, historical exchange rates. Money precision deferred (document).

### Phase 11 — Premium UI/UX + multilingual (largest remaining)
- **Theme**: emerald done. Replace remaining off-theme hardcoded palette colors on redesigned pharmacy pages
  with tokens (`bg-muted`, `text-muted-foreground`, `text-destructive`, emerald accents).
- **Dashboard**: keep real comparisons (fake % removed); align stat-card colors to tokens; verify quick actions deep-link.
- **Tables/POS**: consistent loading/empty/error states; replace `confirm()`/`prompt()` with AlertDialog/Dialog on touched pages; responsive checks.
- **i18n (next-intl, `[locale]` routing)**:
  - Add `next-intl`; create `app/[locale]/layout.tsx`; move route groups (`pharmacy`, `doctor`, `lab`,
    `radiology`, `reception`, `admin`, `finance-manager`, `warehouse`, `dashboard`, `admissions`, `services`,
    `staff`, `login`, `unauthorized`) under `app/[locale]/`.
  - `i18n/request.ts` + `messages/{en,fa,ps}.json`; default `en`.
  - Replace root `proxy.ts` with next-intl middleware (preserve auth/role gating + `x-user-*` headers).
  - `<html lang={locale} dir={isRtl ? "rtl" : "ltr"}>`; RTL via logical properties.
  - Locale switcher in pharmacy header; all `Link`/`router.push` become locale-aware (`@/i18n/navigation`).
  - Translate sidebar/nav + key headings + shared form labels first; medicine identities remain data.
- **Keyboard shortcuts**: implement F2–F8 (quick-stock/POS) and Esc handling on those screens (prompt §19).

### Phase 12 — Verification (tests/build)
- `npx tsc --noEmit` (must be clean; fix the 2 PO errors + any new).
- `npm run lint` on changed files (baseline has many pre-existing `no-explicit-any`; fix only newly introduced).
- `npm run build`.
- Seed scripts dry-run + apply against MongoDB.
- Manual test matrix (prompt §23 subset): generic/branded/generic-only/combination creation; search by
  brand/generic/synonym; quick-stock receive (incl. 20 items); POS sale; returns; cashier; reports; role gates;
  i18n switch + RTL; regression of existing pharmacy pages.

---

## Risks
- **No local MongoDB / Docker in this environment** — cannot run seeds or DB-backed smoke tests here; must be
  executed in the deployment/staging environment. `tsc`/`lint`/`build` still run locally.
- **`[locale]` route restructure** is the single highest-risk change (touches every route + auth/proxy + links).
  Do it last, on a branch, with a full route smoke test; keep the current working app until it passes.
- **DosageForm/Unit migration**: `Medicine.form`/`unit` stay as strings; reference collections are additive +
  synced via helper. Package conversions are additive (not yet wired into inventory math).
- **Requirement volatility**: category was removed per master prompt §2 (an interim message asked to re-add it;
  master prompt is authoritative). If category is later re-introduced, `MedicineCategory` + `category-select.tsx`
  + `lib/data/medicine-categories.ts` remain available to wire back.
- **Money precision** deferred → POS/sales/purchases still use JS numbers (documented limitation).

## Assumptions
- Locales: `en` / `fa` (Dari) / `ps` (Pashto).
- Production DB has 0 medicines (per prior plan), so category removal won't orphan product data.
- `Medicine.form`/`unit` strings remain the working source for POS/stock; reference collections additive.

## Open questions
- None blocking. Uncertain Dari/Pashto translations fall back to English (fields optional) and are flagged for review.