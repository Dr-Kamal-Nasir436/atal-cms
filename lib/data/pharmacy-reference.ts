// lib/data/pharmacy-reference.ts
// Reference data for DosageForm and MedicineUnit collections.
// Consumed by scripts/seed-pharmacy-reference.ts.

export interface DosageFormSeed {
  code: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
}

export const DOSAGE_FORMS: DosageFormSeed[] = [
  { code: "TABLET", nameEn: "Tablet" },
  { code: "CAPSULE", nameEn: "Capsule" },
  { code: "SYRUP", nameEn: "Syrup" },
  { code: "SUSPENSION", nameEn: "Suspension" },
  { code: "ORAL_SOLUTION", nameEn: "Oral Solution" },
  { code: "INJECTION", nameEn: "Injection" },
  { code: "AMPOULE", nameEn: "Ampoule" },
  { code: "VIAL", nameEn: "Vial" },
  { code: "EYE_DROPS", nameEn: "Eye Drops" },
  { code: "EYE_OINTMENT", nameEn: "Eye Ointment" },
  { code: "EAR_DROPS", nameEn: "Ear Drops" },
  { code: "NASAL_DROPS", nameEn: "Nasal Drops" },
  { code: "NASAL_SPRAY", nameEn: "Nasal Spray" },
  { code: "CREAM", nameEn: "Cream" },
  { code: "OINTMENT", nameEn: "Ointment" },
  { code: "GEL", nameEn: "Gel" },
  { code: "LOTION", nameEn: "Lotion" },
  { code: "SUPPOSITORY", nameEn: "Suppository" },
  { code: "POWDER", nameEn: "Powder" },
  { code: "SACHET", nameEn: "Sachet" },
  { code: "ORAL_DROPS", nameEn: "Oral Drops" },
  { code: "INHALER", nameEn: "Inhaler" },
  { code: "NEBULIZER_SOLUTION", nameEn: "Nebulizer Solution" },
  { code: "PATCH", nameEn: "Patch" },
  { code: "MOUTHWASH", nameEn: "Mouthwash" },
  { code: "OTHER", nameEn: "Other" },
];

export interface MedicineUnitSeed {
  code: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
  isBaseUnit: boolean;
}

export const MEDICINE_UNITS: MedicineUnitSeed[] = [
  { code: "TABLET", nameEn: "Tablet", isBaseUnit: true },
  { code: "CAPSULE", nameEn: "Capsule", isBaseUnit: true },
  { code: "BOTTLE", nameEn: "Bottle", isBaseUnit: false },
  { code: "VIAL", nameEn: "Vial", isBaseUnit: false },
  { code: "AMPOULE", nameEn: "Ampoule", isBaseUnit: false },
  { code: "TUBE", nameEn: "Tube", isBaseUnit: false },
  { code: "PACK", nameEn: "Pack", isBaseUnit: false },
  { code: "SACHET", nameEn: "Sachet", isBaseUnit: false },
  { code: "PIECE", nameEn: "Piece", isBaseUnit: false },
  { code: "BOX", nameEn: "Box", isBaseUnit: false },
  { code: "STRIP", nameEn: "Strip", isBaseUnit: false },
];

// Map from code -> display name (English) for quick lookups
export const DOSAGE_FORM_NAMES: Record<string, string> = Object.fromEntries(
  DOSAGE_FORMS.map((f) => [f.code, f.nameEn]),
);

export const MEDICINE_UNIT_NAMES: Record<string, string> = Object.fromEntries(
  MEDICINE_UNITS.map((u) => [u.code, u.nameEn]),
);