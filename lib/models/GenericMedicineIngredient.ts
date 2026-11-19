// lib/models/GenericMedicineIngredient.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IGenericMedicineIngredient extends mongoose.Document {
  genericMedicine: mongoose.Types.ObjectId;
  name: string;
  strength?: string;
  role: "active" | "combination";
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const genericMedicineIngredientSchema = new Schema<IGenericMedicineIngredient>(
  {
    genericMedicine: {
      type: Schema.Types.ObjectId,
      ref: "GenericMedicine",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    strength: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ["active", "combination"],
      default: "active",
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

genericMedicineIngredientSchema.index({ genericMedicine: 1, name: 1 });
genericMedicineIngredientSchema.index({ genericMedicine: 1, sortOrder: 1 });

export const GenericMedicineIngredient =
  models.GenericMedicineIngredient ||
  model<IGenericMedicineIngredient>(
    "GenericMedicineIngredient",
    genericMedicineIngredientSchema,
  );