// lib/models/GenericMedicine.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IGenericMedicine extends mongoose.Document {
  genericId: string;
  name: string;
  nameDari?: string;
  namePashto?: string;
  alternativeNames: string[];
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const genericMedicineSchema = new Schema<IGenericMedicine>(
  {
    genericId: {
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
    nameDari: {
      type: String,
      trim: true,
    },
    namePashto: {
      type: String,
      trim: true,
    },
    alternativeNames: {
      type: [String],
      default: [],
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

genericMedicineSchema.index({ genericId: 1 });
genericMedicineSchema.index({ name: 1 });
genericMedicineSchema.index({ alternativeNames: 1 });
genericMedicineSchema.index({ name: "text", alternativeNames: "text" });

genericMedicineSchema.pre("validate", function (next) {
  if (!this.genericId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.genericId = `GEN${year}${month}${random}`;
  }
  next();
});

export const GenericMedicine =
  models.GenericMedicine ||
  model<IGenericMedicine>("GenericMedicine", genericMedicineSchema);