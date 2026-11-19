// lib/models/MedicinePackageConversion.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IMedicinePackageConversion extends mongoose.Document {
  medicine: mongoose.Types.ObjectId;
  fromUnit: mongoose.Types.ObjectId;
  toUnit: mongoose.Types.ObjectId;
  factor: number;
  createdAt: Date;
  updatedAt: Date;
}

const medicinePackageConversionSchema = new Schema<IMedicinePackageConversion>(
  {
    medicine: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
      index: true,
    },
    fromUnit: {
      type: Schema.Types.ObjectId,
      ref: "MedicineUnit",
      required: true,
    },
    toUnit: {
      type: Schema.Types.ObjectId,
      ref: "MedicineUnit",
      required: true,
    },
    factor: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  {
    timestamps: true,
  },
);

medicinePackageConversionSchema.index({ medicine: 1, fromUnit: 1 }, { unique: true });

export const MedicinePackageConversion =
  models.MedicinePackageConversion ||
  model<IMedicinePackageConversion>(
    "MedicinePackageConversion",
    medicinePackageConversionSchema,
  );