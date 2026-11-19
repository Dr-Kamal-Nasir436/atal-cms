# Pharmacy Category: 24-Category Simplification + Final UX — Plan

## Status of prior work (already in place, keep)
- `Medicine.category` is `required: false`; POST/PUT accept null/empty; empty string coerced to undefined/null.
- `CategorySelect` searchable dropdown wired into: medicines (form + filter), quick-stock (inline add), stock-alerts (filter).
- Reports are null-safe (`$unwind preserveNullAndEmptyArrays` + `r._id || "Uncategorized"`).
- `categories` API supports admin CRUD (POST/PUT/DELETE); `categories/[id]` PUT/DELETE exist.
- Production DB: 140 categories, 0 medicines.

## Decision
Replace the 140 grouped categories with exactly the **24 flat categories** from this prompt. Safe: 0 medicines reference the 140.

## Tasks

### T1 — Catalog: 140 → 24 (flat)
Rewrite `lib/data/medicine-categories.ts`:
- Single flat list of 24 categories, each `{ code, nameEn, nameDari?, namePashto? }`.
- Stable UPPER_SNAKE codes (e.g. `ANTIBIOTICS`, `ANALGESICS`, `ANTIPYRETICS`, `ANTI_INFLAMMATORY_DRUGS`, `ANTIHISTAMINES`, `ANTACIDS`, `ANTIEMETICS`, `ANTIDIABETICS`, `ANTIHYPERTENSIVES`, `CARDIOVASCULAR_MEDICINES`, `RESPIRATORY_MEDICINES`, `ANTIFUNGALS`, `ANTIVIRALS`, `ANTIPARASITICS`, `VITAMINS_SUPPLEMENTS`, `DERMATOLOGICAL_MEDICINES`, `OPHTHALMIC_MEDICINES`, `ENT_MEDICINES`, `GASTROINTESTINAL_MEDICINES`, `HORMONAL_MEDICINES`, `ANESTHETICS`, `EMERGENCY_MEDICINES`, `FIRST_AID`, `OTHER`).
- Provide Dari + Pashto for all 24 (small list).
- No therapeutic groups (flat). Keep `groupCode`/`groupName` unset (or groupName="Categories").
- Keep `POPULAR_CATEGORY_CODES` (subset: Antibiotics, Analgesics, Antipyretics, Antihistamines, Antidiabetics, Vitamins & Supplements, Ophthalmic Medicines).
- Update `TOTAL_CATEGORY_COUNT`.

### T2 — Reseed: replace old 140
Update `scripts/seed-medicine-categories.ts`:
- Add a `--replace` (or default) mode that deletes existing `medicinecategories` docs whose `categoryId` matches the OLD 140 codes / or simply deletes all `medicinecategories` (safe: 0 medicines reference them) then upserts the 24.
- Keep idempotent upsert by `categoryId`.
- Log deleted/inserted/updated counts.
- Run against production (0 medicines → safe).

### T3 — Placeholder text
`components/pharmacy/category-select.tsx`:
- Default `placeholder` → `"Select medicine category (optional)"`.
- Keep `searchPlaceholder` = "Search category...".

### T4 — Admin "add custom category" (UI)
- Add `canManage?: boolean` and `onCreate?: (name: string) => Promise<void>` props to `CategorySelect`.
- When `canManage` and search has no matches (or a footer button), show "+ Add '<query>'" item that calls `onCreate(query)` → POST `/api/pharmacy/categories` (`{ name, groupName: "Custom" }`), then parent refetches categories.
- Wire `canManage` in medicines page (admin/pharmacist/pharmacy_head) and quick-stock, passing a handler that POSTs and re-fetches.
- No new page; minimal, inline.

### T5 — Inventory category filter (per spec "inventory filters")
- Inventory page currently has status/expiry filters, no category filter.
- Add a `CategorySelect` filter to `app/pharmacy/inventory/page.tsx`; extend `app/api/pharmacy/inventory/route.ts` to accept `category` (resolve medicine category via `$lookup`/population filter). If out of scope, mark optional.
- Decision: include as a thin addition; verify it doesn't break existing filters.

### T6 — Verify (testing matrix)
- Create medicine WITHOUT category → success (category null).
- Create with Antibiotics → success; with Analgesics → success.
- Edit medicine → category preserved (populated).
- Add stock (quick-stock) for a medicine with no category → success.
- Filter medicines by category → works; "All" clears.
- Existing records intact (0 medicines; categories = 24 after reseed).
- Reports: profitability by category + stock value by category with a null-category medicine → no crash, shows "Uncategorized".
- `tsc --noEmit`, `eslint` changed files, `npm run build`.
- Restart prod server; smoke-test pages HTTP 200.

## Risks
- Deleting 140 category rows: safe (0 medicines). Reversible by re-running old seed if needed.
- Inventory API category filter: inventory lists `MedicineStock` batches; requires joining medicine→category. Keep minimal; if it risks regressions, gate behind existing filters and test.
- cmdk duplicate-value: popular items excluded from groups already; flat list has no groups so no duplication.
- No new deps (cmdk + popover already used).