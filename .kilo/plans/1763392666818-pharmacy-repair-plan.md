# Medicine Category System Redesign — Implementation Plan

## Context (verified by inspection)
- `lib/models/Medicine.ts:59-64` — `category: { type: ObjectId, ref: "MedicineCategory", required: true, index: true }`. **required: true** is the main blocker.
- `lib/models/MedicineCategory.ts` — schema has `categoryId, name, nameDari, namePashto, description, parentCategory (ObjectId ref), isActive, sortOrder`. Pre-validate hook auto-generates `categoryId` (`CAT{yy}{mm}{rand}`). Indexes on `categoryId, name, parentCategory, isActive`.
- `app/api/pharmacy/medicines/route.ts:13` — `category: z.string().min(1)` (required) + line 164 `MedicineCategory.findById` (404 if missing). GET filters `query.category = category` (line 89).
- `app/api/pharmacy/medicines/[id]/route.ts:14` — `category: z.string().optional()` (already optional on update) + line 147 verifies if provided.
- `app/api/pharmacy/categories/route.ts` — GET (search, isActive, parentOnly, paginate, populate parent) + POST (name, nameDari, namePashto, description, parentCategory, isActive, sortOrder). Already supports everything needed.
- `app/pharmacy/medicines/page.tsx:78` — `category: z.string().min(1, "Category is required")` + plain `<Select>` (lines 573-594) + filter `<Select>` (lines 354-364).
- `app/pharmacy/quick-stock/page.tsx:343` — `!newMedicine.category` blocks submit + `<Select>` (lines 1232-1241).
- `app/pharmacy/stock-alerts/page.tsx:128` — category filter `<Select>`.
- `components/ui/command.tsx` (cmdk) + `components/ui/popover.tsx` available → build searchable dropdown (Combobox pattern).
- `scripts/seed-pharmacy-testdata.js:55` — seeds 1 category `CATTEST01`.
- No i18n framework present (no next-intl/i18next). Dari/Pashto stored as `nameDari`/`namePashto` fields; UI currently English-only. RTL support = CSS `dir` attribute + logical properties.

## Decisions
- **Make `category` optional** in schema (`required: false`), API POST validation (`z.string().optional()`), and form Zod schema (`z.string().optional()`). Empty string / omitted → saved as `null`/`undefined`.
- **Stable code-based identity**: use `categoryId` (e.g. `ANTIBIOTICS`) as the stable business code. Keep `_id` as the DB relationship (ObjectId) — do NOT change Medicine.category ref type (avoids data migration of existing refs). The catalog guarantees unique `categoryId`.
- **Single source of truth**: one catalog file `lib/data/medicine-categories.ts` (140 categories, 18 groups, EN/Dari/Pashto) → consumed by seed script AND exposed via existing `/api/pharmacy/categories` API. All screens fetch from that API (no per-screen lists).
- **Searchable dropdown**: new `components/pharmacy/category-select.tsx` (cmdk Combobox inside Popover). Groups by therapeutic area, search by EN/Dari/Pashto, keyboard nav, Enter select, Esc close, clear option, placeholder "Search or select medicine category". RTL-aware.
- **Legacy migration**: script matches existing medicine categories by name (case-insensitive) against catalog names; reliable matches → repoint to catalog `_id`; unmatched → leave as-is (logged for review). Never delete.
- **No new deps**: cmdk + radix popover already installed.

## Tasks

### T1 — Category catalog data
Create `lib/data/medicine-categories.ts`:
- Export `type TherapeuticGroup = { id: string; nameEn: string; nameDari: string; namePashto: string; categories: CategorySeed[] }`.
- Export `interface CategorySeed { code: string; nameEn: string; nameDari: string; namePashto: string }`.
- Export `MEDICINE_CATEGORY_GROUPS: TherapeuticGroup[]` — all 18 groups (A–R) with the 140 categories listed in the prompt. Stable `code` = UPPER_SNAKE of the English name (e.g. `ANTIBIOTICS`, `NSAIDS`, `PROTON_PUMP_INHIBITORS`).
- Dari/Pashto: provide reasonable translations for each (this is the bulk of the data-entry work).
- Export `ALL_CATEGORIES` flat list + helper `findCategoryByCode`.

### T2 — CategorySelect component
Create `components/pharmacy/category-select.tsx`:
- Props: `value?: string` (category `_id`), `onChange: (id: string) => void`, `groups: CategoryGroup[]`, `placeholder?`, `disabled?`, `clearable?`, `id?`.
- Props accept groups with `{ _id, name, nameDari, namePashto, parentCategory: { _id, name } | null, sortOrder }` (the API shape). Component internally builds a grouped command list keyed by parent group name.
- Popover + Command. `CommandInput` placeholder = "Search or select medicine category". `CommandList` → `CommandGroup` per therapeutic area (sorted by sortOrder). `CommandItem` value=`_id`, label = localized name (uses `name` primary, falls back to Dari/Pashto if a `lang` prop is set). Enter selects, Esc closes (cmdk default). A "Clear selection" item at top when `clearable`.
- RTL: wrap with `dir="auto"`; use logical `ps-`/`pe-` utilities if needed.
- Localized display: accept `lang?: "en" | "dari" | "pashto"`; pick `name`/`nameDari`/`namePashto`. Default "en".
- "Popular categories" quick-picks row (Antibiotics, Analgesics, Antifungals, Antihistamines, Antidiabetics, Vitamins, Ophthalmic Medicines) — render as small badges above the input that set the value directly by code.

### T3 — Model: make category optional
`lib/models/Medicine.ts:59-64`: remove `required: true`. Keep `index: true`. Update `IMedicine.category` type to `mongoose.Types.ObjectId` (unchanged) — it's already nullable at runtime when omitted.

### T4 — API: remove category blockers
- `app/api/pharmacy/medicines/route.ts`:
  - Line 13: `category: z.string().min(1)` → `category: z.string().optional()`.
  - Lines 164-170: only `findById` when `validation.data.category` is truthy; if provided but not found → 404 (keep). If empty/omitted → skip, create with `category: undefined` (Mongoose stores null).
  - `Medicine.create(validation.data)` — pass `category: validation.data.category || undefined`.
- `app/api/pharmacy/medicines/[id]/route.ts`: already optional — no change needed (keep verify-if-provided at 147-156).
- `app/api/pharmacy/medicines/route.ts` GET (line 88-90): category filter stays (filter by ObjectId). No change.
- `app/api/pharmacy/quick-stock/route.ts`: inspect + make category optional (likely passes through to Medicine.create).

### T5 — Forms: replace Select with CategorySelect
- `app/pharmacy/medicines/page.tsx`:
  - Line 78: `category: z.string().min(1, "Category is required")` → `category: z.string().optional()`.
  - Lines 573-594 (form field): replace `<Select>...<SelectContent>...</SelectContent></Select>` with `<CategorySelect value={field.value} onChange={field.onChange} groups={categories} clearable />`. Remove `FormMessage` requirement (keep for optional errors). Update label to remove `*`.
  - Lines 354-364 (filter): keep `<Select>` for filter (works fine; filtering is by known list) OR replace with CategorySelect for consistency. **Decision: replace with CategorySelect** for consistency + search, with an "All Categories" clear option.
  - Fetch categories with `limit=200` (line 223 currently `limit=100`) to ensure all 140 load. Better: add a dedicated lightweight endpoint or bump limit. **Decision: bump to `limit=500`** and update `fetchCategories` to request all.
- `app/pharmacy/quick-stock/page.tsx`:
  - Line 343: remove `!newMedicine.category` from the guard; error message → "Name and dosage are required".
  - Lines 1232-1241: replace `<Select>` with `<CategorySelect>`. Remove `*` from label.
- `app/pharmacy/stock-alerts/page.tsx:128`: replace category `<Select>` with `<CategorySelect clearable>` (value "all" ↔ empty). Keep "all" handling in filter logic.

### T6 — Seed script
Create `scripts/seed-medicine-categories.ts`:
- Connect to `MONGODB_URI` (default `zafaran-clinic`).
- For each group in `MEDICINE_CATEGORY_GROUPS`: upsert group as a `MedicineCategory` doc (code=`GRP_<id>`, parentCategory=null, sortOrder=groupIndex).
- For each category: upsert by `categoryId=code` with `name=nameEn, nameDari, namePashto, parentCategory=groupDoc._id, sortOrder=catIndex, isActive=true`.
- Idempotent: use `updateOne({categoryId}, {$set:...}, {upsert:true})`.
- Log created/updated/skipped counts.

### T7 — Legacy category migration
Create `scripts/migrate-medicine-categories.ts`:
- Load catalog (nameEn/nameDari/namePashto → categoryId). Build case-insensitive lookup by name.
- For each `Medicine` with a `category` that is NOT a valid ObjectId (i.e. legacy free-text stored as string) OR whose populated name doesn't match any catalog category:
  - If name matches a catalog category (reliable) → set `category` to that category's `_id`.
  - Else → leave as-is, collect into `unmatched[]`.
- Also handle the case where `category` is a valid ObjectId but the referenced category no longer exists → leave for review.
- `--dry-run` flag. Log unmatched for admin review. Never delete.

### T8 — Verification
- `npx tsx scripts/seed-medicine-categories.ts --dry-run` then apply against **test DB first**, then production (with confirmation).
- Run existing regression tests (`scripts/regression-*.ts`) to ensure no breakage.
- `npx tsc --noEmit`.
- `npm run lint` on changed files.
- `npm run build`.
- Manual: create medicine without category (succeeds), with Antibiotics (succeeds), keyboard search, edit, quick-stock, filter, legacy records.
- Report changed files + test results.

## Risk / Mitigations
- **Existing data**: category refs are ObjectIds; making field optional doesn't break existing populated docs. Migration only repoints reliable matches.
- **140-category data entry (Dari/Pashto)**: largest effort; translations must be accurate. If uncertain, fall back to English name for missing translations (field optional).
- **`limit=100` on categories fetch**: bump to 500 so all 140 load in one request (140 < 500).
- **cmdk inside Dialog**: ensure Popover portal renders above Dialog (z-index). Test.
- **RTL**: add `dir="auto"` on CategorySelect trigger + list.
- **Performance**: catalog is static in DB (140 docs) — single fetch, cached in component state. No per-request DB hit beyond the list fetch.