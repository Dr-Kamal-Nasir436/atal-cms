// lib/models/MedicineUnit.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IMedicineUnit extends mongoose.Document {
  code: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
  isBaseUnit: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const medicineUnitSchema = new Schema<IMedicineUnit>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    nameEn: {
      type: String,
      required: true,
      trim: true,
    },
    nameDari: {
      type: String,
      trim: true,
    },
    namePashto: {
      type: String,
      trim: true,
    },
    isBaseUnit: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

medicineUnitSchema.index({ code: 1 });
medicineUnitSchema.index({ nameEn: 1 });

export const MedicineUnit =
  models.MedicineUnit || model<IMedicineUnit>("MedicineUnit", medicineUnitSchema);