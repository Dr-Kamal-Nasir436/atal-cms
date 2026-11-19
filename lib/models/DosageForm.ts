// lib/models/DosageForm.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IDosageForm extends mongoose.Document {
  code: string;
  nameEn: string;
  nameDari?: string;
  namePashto?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const dosageFormSchema = new Schema<IDosageForm>(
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

dosageFormSchema.index({ code: 1 });
dosageFormSchema.index({ nameEn: 1 });

export const DosageForm =
  models.DosageForm || model<IDosageForm>("DosageForm", dosageFormSchema);