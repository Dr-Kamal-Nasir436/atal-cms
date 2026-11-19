// lib/models/LabProduct.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ILabProduct extends mongoose.Document {
  productCode: string;
  name: string;
  genericName?: string;
  barcode?: string;
  category: string;
  manufacturer?: string;
  supplier?: mongoose.Types.ObjectId;
  unit: string;
  purchasePrice: number;
  unitCost: number;
  sellingPrice?: number;
  minimumStock: number;
  reorderLevel: number;
  storageRequirements?: string;
  storageConditions?: string;
  requiresPrescription?: boolean;
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LAB_CATEGORIES = [
  "reagent",
  "test_kit",
  "blood_collection_tube",
  "syringe_needle",
  "gloves_ppe",
  "chemical",
  "microscope_slide",
  "sample_collection",
  "disinfectant",
  "consumable",
  "equipment_accessory",
  "other",
] as const;

const labProductSchema = new Schema<ILabProduct>(
  {
    productCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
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
    barcode: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: LAB_CATEGORIES as unknown as string[],
      default: "reagent",
      index: true,
    },
    manufacturer: { type: String, trim: true },
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      index: true,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
      default: "unit",
    },
    purchasePrice: { type: Number, required: true, min: 0, default: 0 },
    unitCost: { type: Number, required: true, min: 0, default: 0 },
    sellingPrice: { type: Number, min: 0, default: 0 },
    minimumStock: { type: Number, required: true, min: 0, default: 10 },
    reorderLevel: { type: Number, required: true, min: 0, default: 20 },
    storageRequirements: { type: String, trim: true },
    storageConditions: { type: String, trim: true },
    requiresPrescription: { type: Boolean, default: false },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

labProductSchema.index({ productCode: 1 });
labProductSchema.index({ name: 1, genericName: 1 });
labProductSchema.index({ category: 1, isActive: 1 });
labProductSchema.index({ barcode: 1 });
labProductSchema.index({
  name: "text",
  genericName: "text",
  barcode: "text",
  productCode: "text",
});

labProductSchema.pre("validate", function (next) {
  if (!this.productCode) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.productCode = `LBP${year}${month}${random}`;
  }
  next();
});

export const LabProduct =
  models.LabProduct || model<ILabProduct>("LabProduct", labProductSchema);
export { LAB_CATEGORIES };