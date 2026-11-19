// lib/models/LabConsumption.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ILabConsumptionItem {
  product: mongoose.Types.ObjectId;
  batch: mongoose.Types.ObjectId;
  name?: string;
  batchNumber: string;
  quantity: number;
  unitCost: number;
}

export interface ILabConsumption extends mongoose.Document {
  consumptionId: string;
  test?: mongoose.Types.ObjectId;
  patient?: mongoose.Types.ObjectId;
  testName: string;
  items: ILabConsumptionItem[];
  totalCost: number;
  recordedBy: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const consumptionItemSchema = new Schema<ILabConsumptionItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "LabProduct",
      required: true,
    },
    batch: {
      type: Schema.Types.ObjectId,
      ref: "LabProductBatch",
      required: true,
    },
    name: { type: String, trim: true },
    batchNumber: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const labConsumptionSchema = new Schema<ILabConsumption>(
  {
    consumptionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    test: {
      type: Schema.Types.ObjectId,
      ref: "LabTest",
      index: true,
    },
    patient: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
      index: true,
    },
    testName: { type: String, required: true, trim: true },
    items: [consumptionItemSchema],
    totalCost: { type: Number, required: true, min: 0, default: 0 },
    recordedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

labConsumptionSchema.index({ consumptionId: 1 });
labConsumptionSchema.index({ test: 1 });
labConsumptionSchema.index({ patient: 1, createdAt: -1 });
labConsumptionSchema.index({ createdAt: -1 });

labConsumptionSchema.pre("validate", function (next) {
  if (!this.consumptionId) {
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    const rand = Math.floor(100 + Math.random() * 900);
    this.consumptionId = `LCS${y}${m}${day}${rand}`;
  }
  next();
});

export const LabConsumption =
  models.LabConsumption ||
  model<ILabConsumption>("LabConsumption", labConsumptionSchema);