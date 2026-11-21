// lib/models/LabTestTemplate.ts

import mongoose, { Schema, model, models } from "mongoose";

export interface ILabTestTemplate extends mongoose.Document {
  testCode: string;
  testName: string;
  category: string;
  description?: string;
  specimenType: string[];
  containerType?: string[];
  sampleVolume?: string;
  fastingRequired: boolean;
  preparationInstructions?: string;
  turnaroundTime: number; // in hours
  turnaroundTimeAsListed?: string; // original source text (e.g. "4 days")
  basePrice: number;
  currency: "AFN" | null; // billing currency; null = not confirmed, never auto-assigned
  active: boolean;
  isPanel: boolean; // true when the template is a grouped panel
  panelComponents: Array<{
    masterCatalogTest: mongoose.Types.ObjectId; // ref to LabTestMasterCatalog
    testName: string; // denormalized component name
  }>;
  masterCatalogTestCode?: string; // link to shared master catalog test_code
  // Clinician guidance (shown separately)
  doctorCommentTemplate?: string; // for the referring doctor
  labTechnicianNoteTemplate?: string; // for the laboratory technician
  // Result handling
  resultType:
    | "numeric"
    | "qualitative"
    | "positive_negative"
    | "microscopic"
    | "configure_per_test";
  unit?: string;
  referenceRange?: string;
  // Source traceability
  sourceSequence?: number;
  sourceFile?: string;
  sourcePage?: number;
  printedSerialNumber?: number;
  // Tenant isolation
  tenantId: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const labTestTemplateSchema = new Schema<ILabTestTemplate>(
  {
    testCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    testName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        "hematology",
        "biochemistry",
        "microbiology",
        "serology",
        "immunology",
        "hormonal",
        "urinalysis",
        "stool_test",
        "molecular",
        "imaging",
        "other",
      ],
    },
    description: {
      type: String,
      trim: true,
    },
    specimenType: [
      {
        type: String,
        enum: [
          "blood",
          "urine",
          "stool",
          "csf",
          "sputum",
          "tissue",
          "swab",
          "other",
        ],
      },
    ],
    containerType: [
      {
        type: String,
      },
    ],
    sampleVolume: {
      type: String,
    },
    fastingRequired: {
      type: Boolean,
      default: false,
    },
    preparationInstructions: {
      type: String,
      trim: true,
    },
    turnaroundTime: {
      type: Number,
      required: true,
      min: 1,
      max: 720, // 30 days in hours
    },
    turnaroundTimeAsListed: {
      type: String,
      trim: true,
    },
    basePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      enum: ["AFN", null],
      default: null,
    },
    active: {
      type: Boolean,
      default: true,
    },
    isPanel: {
      type: Boolean,
      default: false,
    },
    panelComponents: [
      {
        masterCatalogTest: {
          type: Schema.Types.ObjectId,
          ref: "LabTestMasterCatalog",
        },
        testName: { type: String, trim: true },
      },
    ],
    masterCatalogTestCode: {
      type: String,
      trim: true,
    },
    doctorCommentTemplate: {
      type: String,
      trim: true,
    },
    labTechnicianNoteTemplate: {
      type: String,
      trim: true,
    },
    resultType: {
      type: String,
      enum: [
        "numeric",
        "qualitative",
        "positive_negative",
        "microscopic",
        "configure_per_test",
      ],
      default: "configure_per_test",
    },
    unit: {
      type: String,
      trim: true,
    },
    referenceRange: {
      type: String,
      trim: true,
    },
    sourceSequence: {
      type: Number,
    },
    sourceFile: {
      type: String,
      trim: true,
    },
    sourcePage: {
      type: Number,
    },
    printedSerialNumber: {
      type: Number,
    },
    tenantId: {
      type: String,
      required: true,
      default: "default",
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes
labTestTemplateSchema.index({ testName: 1 });
labTestTemplateSchema.index({ category: 1 });
labTestTemplateSchema.index({ active: 1 });
labTestTemplateSchema.index({ basePrice: 1 });
labTestTemplateSchema.index({ createdAt: -1 });
labTestTemplateSchema.index({ currency: 1 });
labTestTemplateSchema.index({ isPanel: 1 });
labTestTemplateSchema.index({ masterCatalogTestCode: 1 });
labTestTemplateSchema.index({ tenantId: 1 });
labTestTemplateSchema.index({ tenantId: 1, category: 1 });
labTestTemplateSchema.index({ tenantId: 1, active: 1 });
labTestTemplateSchema.index({ tenantId: 1, testName: 1 });
// Text index for fast search
labTestTemplateSchema.index({ testName: "text", testCode: "text" });

export const LabTestTemplate =
  models.LabTestTemplate ||
  model<ILabTestTemplate>("LabTestTemplate", labTestTemplateSchema);
