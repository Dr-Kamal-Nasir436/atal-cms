// lib/data/medicine-categories.ts
// Default pharmaceutical category catalog (24 flat categories).
// Single source of truth: consumed by the seed script
// (scripts/seed-medicine-categories.ts) and exposed through
// /api/pharmacy/categories. All screens fetch from that API.
//
// Categories are flat (no therapeutic groups). Dari + Pashto translations are
// provided for every category (the list is small).

export interface CategorySeed {
  /** Stable business code (UPPER_SNAKE). Unique across the catalog. */
  code: string;
  /** English display name. */
  nameEn: string;
  /** Dari (Persian) translation. */
  nameDari?: string;
  /** Pashto translation. */
  namePashto?: string;
}

export interface TherapeuticGroup {
  /** Stable group code (UPPER_SNAKE). */
  id: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
  categories: CategorySeed[];
}

// A single group keeps the existing grouping plumbing working while the catalog
// itself is a flat list. CategorySelect hides the heading when only one group exists.
export const MEDICINE_CATEGORY_GROUPS: TherapeuticGroup[] = [
  {
    id: "CATEGORIES",
    nameEn: "Categories",
    categories: [
      { code: "ANTIBIOTICS", nameEn: "Antibiotics", nameDari: "آنتی بیوتیک", namePashto: "آنٹی بائیوټک" },
      { code: "ANALGESICS", nameEn: "Analgesics", nameDari: "مسکن", namePashto: "د درد کموونکي" },
      { code: "ANTIPYRETICS", nameEn: "Antipyretics", nameDari: "تب بر", namePashto: "د تودوخې کموونکي" },
      { code: "ANTI_INFLAMMATORY_DRUGS", nameEn: "Anti-inflammatory Drugs", nameDari: "ضد التهاب", namePashto: "د التهاب ضد" },
      { code: "ANTIHISTAMINES", nameEn: "Antihistamines", nameDari: "ضد ہیستامین", namePashto: "د ہسټامین ضد" },
      { code: "ANTACIDS", nameEn: "Antacids", nameDari: "آنتی اسید", namePashto: "د تندرو ضد" },
      { code: "ANTIEMETICS", nameEn: "Antiemetics", nameDari: "ضد استفراغ", namePashto: "د استفراغ ضد" },
      { code: "ANTIDIABETICS", nameEn: "Antidiabetics", nameDari: "ضد دیابت", namePashto: "د شکرې ضد" },
      { code: "ANTIHYPERTENSIVES", nameEn: "Antihypertensives", nameDari: "ضد فشار خون", namePashto: "د فشار ضد" },
      { code: "CARDIOVASCULAR_MEDICINES", nameEn: "Cardiovascular Medicines", nameDari: "قلبی عروقی ادویات", namePashto: "د زړه او رگونو درمل" },
      { code: "RESPIRATORY_MEDICINES", nameEn: "Respiratory Medicines", nameDari: "تنفسی ادویات", namePashto: "د سږو درمل" },
      { code: "ANTIFUNGALS", nameEn: "Antifungals", nameDari: "ضد قارچ", namePashto: "د قارچ ضد" },
      { code: "ANTIVIRALS", nameEn: "Antivirals", nameDari: "ضد ویروس", namePashto: "د ویروس ضد" },
      { code: "ANTIPARASITICS", nameEn: "Antiparasitics", nameDari: "ضد انگل", namePashto: "د انگل ضد" },
      { code: "VITAMINS_SUPPLEMENTS", nameEn: "Vitamins & Supplements", nameDari: "ویٹامینونه او مکملونه", namePashto: "ویټامینونه او بشپړوونکي" },
      { code: "DERMATOLOGICAL_MEDICINES", nameEn: "Dermatological Medicines", nameDari: "جلدی ادویات", namePashto: "د جلد درمل" },
      { code: "OPHTHALMIC_MEDICINES", nameEn: "Ophthalmic Medicines", nameDari: "د سترګو درمل", namePashto: "د سترګو درمل" },
      { code: "ENT_MEDICINES", nameEn: "ENT Medicines", nameDari: "د غوږ، پوزه او حلق درمل", namePashto: "د غوږ، پوزه او حلق درمل" },
      { code: "GASTROINTESTINAL_MEDICINES", nameEn: "Gastrointestinal Medicines", nameDari: "گوارشی ادویات", namePashto: "د هاضمې درمل" },
      { code: "HORMONAL_MEDICINES", nameEn: "Hormonal Medicines", nameDari: "ہورمونی ادویات", namePashto: "ہورموني درمل" },
      { code: "ANESTHETICS", nameEn: "Anesthetics", nameDari: "بے هوښ کوونکي", namePashto: "بې هوښوونکي" },
      { code: "EMERGENCY_MEDICINES", nameEn: "Emergency Medicines", nameDari: "عاجل ادویات", namePashto: "عاجل درمل" },
      { code: "FIRST_AID", nameEn: "First Aid", nameDari: "کمک های اولیه", namePashto: "لومړنی مرستې" },
      { code: "OTHER", nameEn: "Other", nameDari: "سایر", namePashto: "نور" },
    ],
  },
];

export interface FlatCategory extends CategorySeed {
  groupCode: string;
  groupNameEn: string;
  groupNameDari?: string;
  groupNamePashto?: string;
}

export const ALL_CATEGORIES: FlatCategory[] = MEDICINE_CATEGORY_GROUPS.flatMap((g) =>
  g.categories.map((c) => ({
    ...c,
    groupCode: g.id,
    groupNameEn: g.nameEn,
    groupNameDari: g.nameDari,
    groupNamePashto: g.namePashto,
  })),
);

export function findCategoryByCode(code: string): FlatCategory | undefined {
  return ALL_CATEGORIES.find((c) => c.code === code);
}

/** Codes surfaced as quick-picks in the dropdown's "Popular categories" section. */
export const POPULAR_CATEGORY_CODES = [
  "ANTIBIOTICS",
  "ANALGESICS",
  "ANTIPYRETICS",
  "ANTIHISTAMINES",
  "ANTIDIABETICS",
  "VITAMINS_SUPPLEMENTS",
  "OPHTHALMIC_MEDICINES",
] as const;

export const TOTAL_CATEGORY_COUNT = ALL_CATEGORIES.length;