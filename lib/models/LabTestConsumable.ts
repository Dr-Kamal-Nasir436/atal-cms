// lib/models/LabTestConsumable.ts
// Configurable test-to-consumable relationships. A lab test (by testName)
// requires a set of products with a configured quantity consumed at the
// actual-use / testing stage.
import mongoose, { Schema, model, models } from "mongoose";

export interface ILabTestConsumableItem {
  product: mongoose.Types.ObjectId;
  quantity: number;
}

export interface ILabTestConsumable extends mongoose.Document {
  testName: string;
  category?: string;
  items: ILabTestConsumableItem[];
  active: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<ILabTestConsumableItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "LabProduct",
      required: true,
    },
    quantity: { type: Number, required: true, min: 0.01 },
  },
  { _id: false },
);

const labTestConsumableSchema = new Schema<ILabTestConsumable>(
  {
    testName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: { type: String, trim: true },
    items: [itemSchema],
    active: { type: Boolean, default: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);

// One config per test name (case-insensitive lookup done in the API)
labTestConsumableSchema.index({ testName: 1 }, { unique: true });

export const LabTestConsumable =
  models.LabTestConsumable ||
  model<ILabTestConsumable>("LabTestConsumable", labTestConsumableSchema);