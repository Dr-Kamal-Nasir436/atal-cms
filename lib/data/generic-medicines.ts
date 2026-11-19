// lib/data/generic-medicines.ts
// Central Generic Medicine catalog (INN-based), grouped by therapeutic area.
// Consumed by scripts/seed-generic-medicines.ts and exposed via /api/pharmacy/generics.
//
// IMPORTANT (see prompt §22): This is an inventory reference, not a prescribing
// system. Verify INN spelling, combination strengths, and local regulatory status
// before production use. nameDari/namePashto are optional and may be added later;
// English INN names are the source of truth here.

export interface GenericMedicineIngredientSeed {
  name: string;
  strength?: string;
}

export interface GenericMedicineSeed {
  /** Stable UPPER_SNAKE code, e.g. PARACETAMOL, AMOXICILLIN_CLAVULANIC_ACID */
  code: string;
  /** INN (English) name */
  name: string;
  nameDari?: string;
  namePashto?: string;
  alternativeNames?: string[];
  /** Only for combination products */
  ingredients?: GenericMedicineIngredientSeed[];
  /** Optional dosage-form codes (see lib/data/pharmacy-reference.ts) */
  dosageForms?: string[];
}

export interface GenericMedicineGroup {
  id: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
  medicines: GenericMedicineSeed[];
}

export const GENERIC_MEDICINE_GROUPS: GenericMedicineGroup[] = [
  {
    id: "PAIN_FEVER",
    nameEn: "Pain and Fever",
    nameDari: "درد و تب",
    namePashto: "درد او تبه",
    medicines: [
      { code: "PARACETAMOL", name: "Paracetamol", alternativeNames: ["Acetaminophen", "Panadol"], dosageForms: ["TABLET", "SUSPENSION", "SUPPOSITORY", "INJECTION"] },
      { code: "IBUPROFEN", name: "Ibuprofen", alternativeNames: ["Brufen", "Advil"], dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "DICLOFENAC", name: "Diclofenac", alternativeNames: ["Voltaren"], dosageForms: ["TABLET", "INJECTION", "GEL"] },
      { code: "NAPROXEN", name: "Naproxen", dosageForms: ["TABLET"] },
      { code: "ASPIRIN", name: "Aspirin", alternativeNames: ["Acetylsalicylic Acid"], dosageForms: ["TABLET"] },
      { code: "CELECOXIB", name: "Celecoxib", dosageForms: ["CAPSULE"] },
      { code: "MELOXICAM", name: "Meloxicam", dosageForms: ["TABLET"] },
      { code: "KETOROLAC", name: "Ketorolac", dosageForms: ["TABLET", "INJECTION"] },
      { code: "TRAMADOL", name: "Tramadol", dosageForms: ["TABLET", "CAPSULE", "INJECTION"] },
      { code: "MORPHINE", name: "Morphine", dosageForms: ["TABLET", "INJECTION"] },
    ],
  },
  {
    id: "ANTIBIOTICS",
    nameEn: "Antibiotics",
    nameDari: "آنتی بیوتیک‌ها",
    namePashto: "انټي بيوتيکونه",
    medicines: [
      { code: "AMOXICILLIN", name: "Amoxicillin", dosageForms: ["CAPSULE", "SUSPENSION"] },
      { code: "AMOXICILLIN_CLAVULANIC_ACID", name: "Amoxicillin + Clavulanic Acid", alternativeNames: ["Co-amoxiclav", "Augmentin"], ingredients: [{ name: "Amoxicillin" }, { name: "Clavulanic Acid" }], dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "AMPICILLIN", name: "Ampicillin", dosageForms: ["CAPSULE", "INJECTION"] },
      { code: "AZITHROMYCIN", name: "Azithromycin", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "CLARITHROMYCIN", name: "Clarithromycin", dosageForms: ["TABLET"] },
      { code: "CEFIXIME", name: "Cefixime", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "CEFTRIAXONE", name: "Ceftriaxone", dosageForms: ["INJECTION"] },
      { code: "CEFUROXIME", name: "Cefuroxime", dosageForms: ["TABLET", "INJECTION"] },
      { code: "CEFPODOXIME", name: "Cefpodoxime", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "CEPHALEXIN", name: "Cephalexin", alternativeNames: ["Cephalexin"], dosageForms: ["CAPSULE", "SUSPENSION"] },
      { code: "CIPROFLOXACIN", name: "Ciprofloxacin", dosageForms: ["TABLET", "INJECTION"] },
      { code: "LEVOFLOXACIN", name: "Levofloxacin", dosageForms: ["TABLET", "INJECTION"] },
      { code: "MOXIFLOXACIN", name: "Moxifloxacin", dosageForms: ["TABLET"] },
      { code: "DOXYCYCLINE", name: "Doxycycline", dosageForms: ["CAPSULE", "TABLET"] },
      { code: "TETRACYCLINE", name: "Tetracycline", dosageForms: ["CAPSULE"] },
      { code: "METRONIDAZOLE", name: "Metronidazole", alternativeNames: ["Flagyl"], dosageForms: ["TABLET", "SUSPENSION", "INJECTION"] },
      { code: "CLINDAMYCIN", name: "Clindamycin", dosageForms: ["CAPSULE", "INJECTION"] },
      { code: "GENTAMICIN", name: "Gentamicin", dosageForms: ["INJECTION"] },
      { code: "AMIKACIN", name: "Amikacin", dosageForms: ["INJECTION"] },
      { code: "MEROPENEM", name: "Meropenem", dosageForms: ["INJECTION"] },
      { code: "PIPERACILLIN_TAZOBACTAM", name: "Piperacillin + Tazobactam", ingredients: [{ name: "Piperacillin" }, { name: "Tazobactam" }], dosageForms: ["INJECTION"] },
      { code: "NITROFURANTOIN", name: "Nitrofurantoin", dosageForms: ["TABLET", "CAPSULE"] },
      { code: "SULFAMETHOXAZOLE_TRIMETHOPRIM", name: "Sulfamethoxazole + Trimethoprim", alternativeNames: ["Co-trimoxazole", "Septrin"], ingredients: [{ name: "Sulfamethoxazole" }, { name: "Trimethoprim" }], dosageForms: ["TABLET", "SUSPENSION"] },
    ],
  },
  {
    id: "ANTIFUNGALS",
    nameEn: "Antifungals",
    nameDari: "ضد قارچ‌ها",
    namePashto: "د فنګونو ضد",
    medicines: [
      { code: "FLUCONAZOLE", name: "Fluconazole", dosageForms: ["CAPSULE", "TABLET", "SUSPENSION"] },
      { code: "CLOTRIMAZOLE", name: "Clotrimazole", dosageForms: ["CREAM", "TABLET"] },
      { code: "MICONAZOLE", name: "Miconazole", dosageForms: ["CREAM", "GEL"] },
      { code: "KETOCONAZOLE", name: "Ketoconazole", dosageForms: ["TABLET", "CREAM"] },
      { code: "TERBINAFINE", name: "Terbinafine", dosageForms: ["TABLET", "CREAM"] },
      { code: "NYSTATIN", name: "Nystatin", dosageForms: ["SUSPENSION", "TABLET"] },
      { code: "ITRACONAZOLE", name: "Itraconazole", dosageForms: ["CAPSULE"] },
    ],
  },
  {
    id: "ANTIVIRALS",
    nameEn: "Antivirals",
    nameDari: "ضد ویروس‌ها",
    namePashto: "د ویروسونو ضد",
    medicines: [
      { code: "ACYCLOVIR", name: "Acyclovir", alternativeNames: ["Aciclovir"], dosageForms: ["TABLET", "CREAM"] },
      { code: "VALACYCLOVIR", name: "Valacyclovir", dosageForms: ["TABLET"] },
      { code: "OSELTAMIVIR", name: "Oseltamivir", alternativeNames: ["Tamiflu"], dosageForms: ["CAPSULE", "SUSPENSION"] },
      { code: "TENOFOVIR", name: "Tenofovir", dosageForms: ["TABLET"] },
      { code: "LAMIVUDINE", name: "Lamivudine", dosageForms: ["TABLET"] },
      { code: "ENTECAVIR", name: "Entecavir", dosageForms: ["TABLET"] },
    ],
  },
  {
    id: "GASTROINTESTINAL",
    nameEn: "Gastrointestinal",
    nameDari: "گوارش",
    namePashto: "هاضمه",
    medicines: [
      { code: "OMEPRAZOLE", name: "Omeprazole", dosageForms: ["CAPSULE", "TABLET"] },
      { code: "ESOMEPRAZOLE", name: "Esomeprazole", dosageForms: ["TABLET"] },
      { code: "PANTOPRAZOLE", name: "Pantoprazole", dosageForms: ["TABLET"] },
      { code: "LANSOPRAZOLE", name: "Lansoprazole", dosageForms: ["CAPSULE"] },
      { code: "FAMOTIDINE", name: "Famotidine", dosageForms: ["TABLET"] },
      { code: "DOMPERIDONE", name: "Domperidone", dosageForms: ["TABLET"] },
      { code: "METOCLOPRAMIDE", name: "Metoclopramide", dosageForms: ["TABLET", "INJECTION"] },
      { code: "ONDANSETRON", name: "Ondansetron", dosageForms: ["TABLET", "INJECTION"] },
      { code: "LOPERAMIDE", name: "Loperamide", dosageForms: ["CAPSULE"] },
      { code: "LACTULOSE", name: "Lactulose", dosageForms: ["ORAL_SOLUTION"] },
      { code: "BISACODYL", name: "Bisacodyl", dosageForms: ["TABLET"] },
      { code: "SENNA", name: "Senna", dosageForms: ["TABLET"] },
      { code: "POLYETHYLENE_GLYCOL", name: "Polyethylene Glycol", alternativeNames: ["PEG"], dosageForms: ["POWDER", "SACHET"] },
      { code: "HYOSCINE_BUTYLBROMIDE", name: "Hyoscine Butylbromide", alternativeNames: ["Buscopan"], dosageForms: ["TABLET"] },
      { code: "SIMETHICONE", name: "Simethicone", dosageForms: ["SUSPENSION", "TABLET"] },
    ],
  },
  {
    id: "CARDIOVASCULAR",
    nameEn: "Cardiovascular",
    nameDari: "قلب و عروق",
    namePashto: "د زړه او وینو رګونه",
    medicines: [
      { code: "AMLODIPINE", name: "Amlodipine", dosageForms: ["TABLET"] },
      { code: "NIFEDIPINE", name: "Nifedipine", dosageForms: ["TABLET", "CAPSULE"] },
      { code: "LOSARTAN", name: "Losartan", dosageForms: ["TABLET"] },
      { code: "VALSARTAN", name: "Valsartan", dosageForms: ["TABLET"] },
      { code: "TELMISARTAN", name: "Telmisartan", dosageForms: ["TABLET"] },
      { code: "ENALAPRIL", name: "Enalapril", dosageForms: ["TABLET"] },
      { code: "LISINOPRIL", name: "Lisinopril", dosageForms: ["TABLET"] },
      { code: "CAPTOPRIL", name: "Captopril", dosageForms: ["TABLET"] },
      { code: "ATENOLOL", name: "Atenolol", dosageForms: ["TABLET"] },
      { code: "METOPROLOL", name: "Metoprolol", dosageForms: ["TABLET"] },
      { code: "BISOPROLOL", name: "Bisoprolol", dosageForms: ["TABLET"] },
      { code: "CARVEDILOL", name: "Carvedilol", dosageForms: ["TABLET"] },
      { code: "FUROSEMIDE", name: "Furosemide", alternativeNames: ["Lasix"], dosageForms: ["TABLET", "INJECTION"] },
      { code: "HYDROCHLOROTHIAZIDE", name: "Hydrochlorothiazide", dosageForms: ["TABLET"] },
      { code: "SPIRONOLACTONE", name: "Spironolactone", dosageForms: ["TABLET"] },
      { code: "ATORVASTATIN", name: "Atorvastatin", dosageForms: ["TABLET"] },
      { code: "ROSUVASTATIN", name: "Rosuvastatin", dosageForms: ["TABLET"] },
      { code: "SIMVASTATIN", name: "Simvastatin", dosageForms: ["TABLET"] },
      { code: "CLOPIDOGREL", name: "Clopidogrel", dosageForms: ["TABLET"] },
      { code: "WARFARIN", name: "Warfarin", dosageForms: ["TABLET"] },
      { code: "APIXABAN", name: "Apixaban", dosageForms: ["TABLET"] },
      { code: "RIVAROXABAN", name: "Rivaroxaban", dosageForms: ["TABLET"] },
    ],
  },
  {
    id: "DIABETES_ENDOCRINE",
    nameEn: "Diabetes and Endocrine",
    nameDari: "دیابت و غدد",
    namePashto: "شکرې او غدوده",
    medicines: [
      { code: "METFORMIN", name: "Metformin", dosageForms: ["TABLET"] },
      { code: "GLICLAZIDE", name: "Gliclazide", dosageForms: ["TABLET"] },
      { code: "GLIMEPIRIDE", name: "Glimepiride", dosageForms: ["TABLET"] },
      { code: "GLIBENCLAMIDE", name: "Glibenclamide", alternativeNames: ["Glyburide"], dosageForms: ["TABLET"] },
      { code: "SITAGLIPTIN", name: "Sitagliptin", dosageForms: ["TABLET"] },
      { code: "LINAGLIPTIN", name: "Linagliptin", dosageForms: ["TABLET"] },
      { code: "EMPAGLIFLOZIN", name: "Empagliflozin", dosageForms: ["TABLET"] },
      { code: "DAPAGLIFLOZIN", name: "Dapagliflozin", dosageForms: ["TABLET"] },
      { code: "REGULAR_INSULIN", name: "Regular Insulin", dosageForms: ["INJECTION"] },
      { code: "NPH_INSULIN", name: "NPH Insulin", dosageForms: ["INJECTION"] },
      { code: "INSULIN_GLARGINE", name: "Insulin Glargine", dosageForms: ["INJECTION"] },
      { code: "LEVOTHYROXINE", name: "Levothyroxine", dosageForms: ["TABLET"] },
      { code: "CARBIMAZOLE", name: "Carbimazole", dosageForms: ["TABLET"] },
      { code: "METHIMAZOLE", name: "Methimazole", dosageForms: ["TABLET"] },
      { code: "HYDROCORTISONE", name: "Hydrocortisone", dosageForms: ["TABLET", "INJECTION", "CREAM"] },
    ],
  },
  {
    id: "ALLERGY_RESPIRATORY",
    nameEn: "Allergy and Respiratory",
    nameDari: "حساسیت و تنفسی",
    namePashto: "حساسیت او تنفسي",
    medicines: [
      { code: "CETIRIZINE", name: "Cetirizine", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "LEVOCETIRIZINE", name: "Levocetirizine", dosageForms: ["TABLET"] },
      { code: "LORATADINE", name: "Loratadine", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "FEXOFENADINE", name: "Fexofenadine", dosageForms: ["TABLET"] },
      { code: "CHLORPHENIRAMINE", name: "Chlorpheniramine", dosageForms: ["TABLET", "INJECTION"] },
      { code: "DIPHENHYDRAMINE", name: "Diphenhydramine", dosageForms: ["TABLET", "INJECTION"] },
      { code: "SALBUTAMOL", name: "Salbutamol", alternativeNames: ["Albuterol"], dosageForms: ["INHALER", "TABLET", "NEBULIZER_SOLUTION"] },
      { code: "BUDESONIDE", name: "Budesonide", dosageForms: ["INHALER", "NEBULIZER_SOLUTION"] },
      { code: "BECLOMETASONE", name: "Beclometasone", dosageForms: ["INHALER"] },
      { code: "MONTELUKAST", name: "Montelukast", dosageForms: ["TABLET"] },
      { code: "THEOPHYLLINE", name: "Theophylline", dosageForms: ["TABLET"] },
      { code: "AMBROXOL", name: "Ambroxol", dosageForms: ["TABLET", "SYRUP"] },
      { code: "BROMHEXINE", name: "Bromhexine", dosageForms: ["TABLET", "SYRUP"] },
      { code: "ACETYLCYSTEINE", name: "Acetylcysteine", dosageForms: ["SACHET", "TABLET"] },
      { code: "DEXTROMETHORPHAN", name: "Dextromethorphan", dosageForms: ["SYRUP"] },
    ],
  },
  {
    id: "NEUROLOGY",
    nameEn: "Neurology",
    nameDari: "اعصاب",
    namePashto: "د اعصابو",
    medicines: [
      { code: "CARBAMAZEPINE", name: "Carbamazepine", dosageForms: ["TABLET"] },
      { code: "SODIUM_VALPROATE", name: "Sodium Valproate", alternativeNames: ["Valproic Acid"], dosageForms: ["TABLET", "SYRUP"] },
      { code: "LEVETIRACETAM", name: "Levetiracetam", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "PHENYTOIN", name: "Phenytoin", dosageForms: ["CAPSULE", "TABLET"] },
      { code: "GABAPENTIN", name: "Gabapentin", dosageForms: ["CAPSULE", "TABLET"] },
      { code: "PREGABALIN", name: "Pregabalin", dosageForms: ["CAPSULE"] },
      { code: "AMITRIPTYLINE", name: "Amitriptyline", dosageForms: ["TABLET"] },
      { code: "FLUOXETINE", name: "Fluoxetine", dosageForms: ["CAPSULE", "TABLET"] },
      { code: "SERTRALINE", name: "Sertraline", dosageForms: ["TABLET"] },
      { code: "ESCITALOPRAM", name: "Escitalopram", dosageForms: ["TABLET"] },
      { code: "DIAZEPAM", name: "Diazepam", dosageForms: ["TABLET", "INJECTION"] },
      { code: "CLONAZEPAM", name: "Clonazepam", dosageForms: ["TABLET"] },
      { code: "LEVODOPA_CARBIDOPA", name: "Levodopa + Carbidopa", alternativeNames: ["Co-careldopa"], ingredients: [{ name: "Levodopa" }, { name: "Carbidopa" }], dosageForms: ["TABLET"] },
    ],
  },
  {
    id: "VITAMINS_NUTRITION",
    nameEn: "Vitamins and Nutrition",
    nameDari: "ویتامین‌ها و تغذیه",
    namePashto: "ویټامینونه او تغذیه",
    medicines: [
      { code: "FOLIC_ACID", name: "Folic Acid", dosageForms: ["TABLET"] },
      { code: "FERROUS_SULFATE", name: "Ferrous Sulfate", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "FERROUS_FUMARATE", name: "Ferrous Fumarate", dosageForms: ["TABLET"] },
      { code: "CYANOCOBALAMIN", name: "Cyanocobalamin", alternativeNames: ["Vitamin B12"], dosageForms: ["TABLET", "INJECTION"] },
      { code: "CHOLECALCIFEROL", name: "Cholecalciferol", alternativeNames: ["Vitamin D3"], dosageForms: ["TABLET", "SACHET"] },
      { code: "CALCIUM_CARBONATE", name: "Calcium Carbonate", dosageForms: ["TABLET"] },
      { code: "MAGNESIUM", name: "Magnesium", dosageForms: ["TABLET"] },
      { code: "ZINC_SULFATE", name: "Zinc Sulfate", dosageForms: ["TABLET", "SUSPENSION"] },
      { code: "VITAMIN_C", name: "Vitamin C", alternativeNames: ["Ascorbic Acid"], dosageForms: ["TABLET"] },
      { code: "VITAMIN_B_COMPLEX", name: "Vitamin B Complex", dosageForms: ["TABLET"] },
      { code: "MULTIVITAMINS", name: "Multivitamins", dosageForms: ["TABLET", "SUSPENSION"] },
    ],
  },
  {
    id: "DERMATOLOGY",
    nameEn: "Dermatology",
    nameDari: "جلدی",
    namePashto: "د جلد",
    medicines: [
      { code: "HYDROCORTISONE", name: "Hydrocortisone", dosageForms: ["CREAM"] },
      { code: "BETAMETHASONE", name: "Betamethasone", dosageForms: ["CREAM", "TABLET"] },
      { code: "CLOTRIMAZOLE", name: "Clotrimazole", dosageForms: ["CREAM"] },
      { code: "MUPIROCIN", name: "Mupirocin", dosageForms: ["CREAM", "OINTMENT"] },
      { code: "FUSIDIC_ACID", name: "Fusidic Acid", dosageForms: ["CREAM"] },
      { code: "BENZOYL_PEROXIDE", name: "Benzoyl Peroxide", dosageForms: ["CREAM", "GEL"] },
      { code: "ADAPALENE", name: "Adapalene", dosageForms: ["GEL", "CREAM"] },
      { code: "PERMETHRIN", name: "Permethrin", dosageForms: ["CREAM"] },
      { code: "CALAMINE", name: "Calamine", dosageForms: ["CREAM", "LOTION"] },
    ],
  },
  {
    id: "OPHTHALMOLOGY",
    nameEn: "Ophthalmology",
    nameDari: "چشمی",
    namePashto: "د سترګو",
    medicines: [
      { code: "TIMOLOL", name: "Timolol", dosageForms: ["EYE_DROPS"] },
      { code: "LATANOPROST", name: "Latanoprost", dosageForms: ["EYE_DROPS"] },
      { code: "BRIMONIDINE", name: "Brimonidine", dosageForms: ["EYE_DROPS"] },
      { code: "DORZOLAMIDE", name: "Dorzolamide", dosageForms: ["EYE_DROPS"] },
      { code: "TROPICAMIDE", name: "Tropicamide", dosageForms: ["EYE_DROPS"] },
      { code: "CYCLOPENTOLATE", name: "Cyclopentolate", dosageForms: ["EYE_DROPS"] },
      { code: "MOXIFLOXACIN", name: "Moxifloxacin", dosageForms: ["EYE_DROPS"] },
      { code: "TOBRAMYCIN", name: "Tobramycin", dosageForms: ["EYE_DROPS"] },
      { code: "CHLORAMPHENICOL", name: "Chloramphenicol", dosageForms: ["EYE_DROPS", "EYE_OINTMENT"] },
      { code: "CARBOXYMETHYLCELLULOSE", name: "Carboxymethylcellulose", dosageForms: ["EYE_DROPS"] },
      { code: "SODIUM_HYALURONATE", name: "Sodium Hyaluronate", dosageForms: ["EYE_DROPS"] },
      { code: "PREDNISOLONE_ACETATE", name: "Prednisolone Acetate", dosageForms: ["EYE_DROPS"] },
      { code: "DEXAMETHASONE", name: "Dexamethasone", dosageForms: ["EYE_DROPS", "TABLET", "INJECTION"] },
      { code: "FLUOROMETHOLONE", name: "Fluorometholone", dosageForms: ["EYE_DROPS"] },
    ],
  },
  {
    id: "GYNECOLOGY_UROLOGY",
    nameEn: "Gynecology and Urology",
    nameDari: "زنان و ادرار",
    namePashto: "د ښځو او پیشاب",
    medicines: [
      { code: "FLUCONAZOLE", name: "Fluconazole", dosageForms: ["CAPSULE"] },
      { code: "CLOTRIMAZOLE", name: "Clotrimazole", dosageForms: ["TABLET", "CREAM"] },
      { code: "METRONIDAZOLE", name: "Metronidazole", dosageForms: ["TABLET"] },
      { code: "MICONAZOLE", name: "Miconazole", dosageForms: ["CREAM"] },
      { code: "PROGESTERONE", name: "Progesterone", dosageForms: ["CAPSULE", "INJECTION"] },
      { code: "MEDROXYPROGESTERONE", name: "Medroxyprogesterone", dosageForms: ["TABLET"] },
      { code: "ETHINYLESTRADIOL_LEVONORGESTREL", name: "Ethinylestradiol + Levonorgestrel", ingredients: [{ name: "Ethinylestradiol" }, { name: "Levonorgestrel" }], dosageForms: ["TABLET"] },
      { code: "TAMSULOSIN", name: "Tamsulosin", dosageForms: ["CAPSULE"] },
      { code: "FINASTERIDE", name: "Finasteride", dosageForms: ["TABLET"] },
      { code: "SILDENAFIL", name: "Sildenafil", dosageForms: ["TABLET"] },
    ],
  },
];

// Flat list helper
export const ALL_GENERIC_MEDICINES: GenericMedicineSeed[] =
  GENERIC_MEDICINE_GROUPS.flatMap((g) => g.medicines);

// Deduplicated total (some generics appear in multiple groups, e.g. Fluconazole)
export const TOTAL_GENERIC_COUNT = new Set(
  ALL_GENERIC_MEDICINES.map((m) => m.code),
).size;