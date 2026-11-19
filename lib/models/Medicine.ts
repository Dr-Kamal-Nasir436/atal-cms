// lib/models/Medicine.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IMedicine extends mongoose.Document {
  medicineId: string;
  name: string;
  genericName?: string;
  brandName?: string;
  category: mongoose.Types.ObjectId;
  genericMedicine?: mongoose.Types.ObjectId;
  dosageForm?: mongoose.Types.ObjectId;
  baseUnit?: mongoose.Types.ObjectId;
  form: string;
  dosage: string;
  strength?: string;
  productCode?: string;
  manufacturer?: string;
  barcode?: string;
  description?: string;
  imageUrl?: string;
  unit: string; // tablet, capsule, ml, mg, etc.
  minimumStock: number;
  maximumStock?: number;
  reorderLevel: number;
  reorderQuantity: number;
  purchasePrice: number;
  sellingPrice: number;
  taxRate: number;
  discountAllowed: boolean;
  maxDiscountPercent: number;
  requiresPrescription: boolean;
  controlledSubstance: boolean;
  storageConditions?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const medicineSchema = new Schema<IMedicine>(
  {
    medicineId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    genericName: {
      type: String,
      trim: true,
      index: true,
    },
    brandName: {
      type: String,
      trim: true,
      index: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: "MedicineCategory",
      required: false,
      index: true,
    },
    genericMedicine: {
      type: Schema.Types.ObjectId,
      ref: "GenericMedicine",
      required: false,
      index: true,
    },
    dosageForm: {
      type: Schema.Types.ObjectId,
      ref: "DosageForm",
      required: false,
      index: true,
    },
    baseUnit: {
      type: Schema.Types.ObjectId,
      ref: "MedicineUnit",
      required: false,
    },
    form: {
      type: String,
      required: true,
      trim: true,
    },
    dosage: {
      type: String,
      required: false,
      trim: true,
    },
    strength: {
      type: String,
      trim: true,
    },
    productCode: {
      type: String,
      trim: true,
      index: true,
    },
    manufacturer: {
      type: String,
      trim: true,
      index: true,
    },
    barcode: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    description: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      default: "tablet",
    },
    minimumStock: {
      type: Number,
      required: true,
      default: 10,
      min: 0,
    },
    maximumStock: {
      type: Number,
      min: 0,
    },
    reorderLevel: {
      type: Number,
      required: true,
      default: 20,
      min: 0,
    },
    reorderQuantity: {
      type: Number,
      required: true,
      default: 100,
      min: 1,
    },
    purchasePrice: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    discountAllowed: {
      type: Boolean,
      default: true,
    },
    maxDiscountPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 100,
    },
    requiresPrescription: {
      type: Boolean,
      default: false,
    },
    controlledSubstance: {
      type: Boolean,
      default: false,
    },
    storageConditions: {
      type: String,
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

medicineSchema.index({ medicineId: 1 });
medicineSchema.index({ name: 1, genericName: 1 });
medicineSchema.index({ category: 1, isActive: 1 });
medicineSchema.index({ barcode: 1 });
medicineSchema.index({ requiresPrescription: 1 });
medicineSchema.index({ controlledSubstance: 1 });

// Text search index
medicineSchema.index({ 
  name: "text", 
  genericName: "text", 
  brandName: "text", 
  barcode: "text" 
});

medicineSchema.pre("validate", function (next) {
  if (!this.medicineId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.medicineId = `MED${year}${month}${random}`;
  }
  next();
});

export const Medicine = models.Medicine || model<IMedicine>("Medicine", medicineSchema);