// lib/models/LabTestMasterCatalog.ts
// Reusable master catalog of laboratory test definitions (325 entries).
// These are shared, reusable test definitions that individual templates and
// panel components link to, preventing duplicate clinical test records.

import mongoose, { Schema, model, models } from "mongoose";

export interface ILabTestMasterCatalogPrice {
  amount?: number;
  currency: "AFN" | null;
  sourceCurrencyLabel?: string;
}

export interface ILabTestMasterCatalog extends mongoose.Document {
  testCode: string; // e.g. LAB-001 (unique within catalog)
  testName: string;
  department: string;
  category: string;
  synonyms: string[];
  specimen: string;
  collectionContainer?: string;
  method?: string;
  resultType:
    | "numeric"
    | "qualitative"
    | "positive_negative"
    | "microscopic"
    | "qualitative_or_numeric";
  unit?: string;
  referenceRange: any; // per age/sex/pregnancy bands from source
  criticalLimits: any;
  doctorCommentTemplate: string;
  technicianCommentTemplate: string;
  resultInterpretationOptions: string[];
  requiresManualVerification: boolean;
  active: boolean;
  price: ILabTestMasterCatalogPrice;
  priceStatus?: string;
  notes?: string;
  doctorCommentRequired: boolean;
  labTechnicianNoteRequired: boolean;
  // Tenant isolation
  tenantId: string;
  createdAt: Date;
  updatedAt: Date;
}

const labTestMasterCatalogSchema = new Schema<ILabTestMasterCatalog>(
  {
    testCode: {
      type: String,
      required: true,
      trim: true,
    },
    testName: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    synonyms: [{ type: String, trim: true }],
    specimen: {
      type: String,
      required: true,
      trim: true,
    },
    collectionContainer: { type: String, trim: true },
    method: { type: String, trim: true },
    resultType: {
      type: String,
      enum: [
        "numeric",
        "qualitative",
        "positive_negative",
        "microscopic",
        "qualitative_or_numeric",
      ],
      required: true,
    },
    unit: { type: String, trim: true },
    referenceRange: { type: Schema.Types.Mixed },
    criticalLimits: { type: Schema.Types.Mixed },
    doctorCommentTemplate: { type: String, trim: true },
    technicianCommentTemplate: { type: String, trim: true },
    resultInterpretationOptions: [{ type: String, trim: true }],
    requiresManualVerification: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    price: {
      amount: { type: Number, min: 0 },
      currency: { type: String, enum: ["AFN", null], default: null },
      sourceCurrencyLabel: { type: String, trim: true },
    },
    priceStatus: { type: String, trim: true },
    notes: { type: String, trim: true },
    doctorCommentRequired: { type: Boolean, default: false },
    labTechnicianNoteRequired: { type: Boolean, default: false },
    tenantId: {
      type: String,
      required: true,
      default: "default",
      trim: true,
    },
  },
  { timestamps: true },
);

// Indexes
labTestMasterCatalogSchema.index({ testName: 1 });
labTestMasterCatalogSchema.index({ testCode: 1 }, { unique: true });
labTestMasterCatalogSchema.index({ department: 1 });
labTestMasterCatalogSchema.index({ category: 1 });
labTestMasterCatalogSchema.index({ active: 1 });
labTestMasterCatalogSchema.index({ resultType: 1 });
labTestMasterCatalogSchema.index({ tenantId: 1 });
labTestMasterCatalogSchema.index({ tenantId: 1, active: 1 });
labTestMasterCatalogSchema.index({ tenantId: 1, department: 1 });
labTestMasterCatalogSchema.index({ testName: "text", testCode: "text", synonyms: "text" });

export const LabTestMasterCatalog =
  models.LabTestMasterCatalog ||
  model<ILabTestMasterCatalog>("LabTestMasterCatalog", labTestMasterCatalogSchema);
