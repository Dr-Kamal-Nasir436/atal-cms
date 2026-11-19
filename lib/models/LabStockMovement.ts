// lib/models/LabStockMovement.ts
import mongoose, { Schema, model, models } from "mongoose";

export type LabMovementType =
  | "purchase"
  | "consumption"
  | "adjustment"
  | "transfer"
  | "return"
  | "return_to_supplier"
  | "damage"
  | "expiry"
  | "opening";

export interface ILabStockMovement extends mongoose.Document {
  movementId: string;
  product: mongoose.Types.ObjectId;
  batch: mongoose.Types.ObjectId;
  type: LabMovementType;
  quantity: number; // signed
  previousQuantity: number;
  newQuantity: number;
  unitCost: number;
  batchNumber: string;
  expiryDate: Date;
  referenceId?: string;
  referenceType?:
    | "purchase_order"
    | "lab_test"
    | "stock_adjustment"
    | "transfer"
    | "manual"
    | "return";
  referenceModel?: string;
  supplier?: mongoose.Types.ObjectId;
  patient?: mongoose.Types.ObjectId;
  testName?: string;
  performedBy: mongoose.Types.ObjectId;
  authorizedBy?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
}

const labStockMovementSchema = new Schema<ILabStockMovement>(
  {
    movementId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: "LabProduct",
      required: true,
      index: true,
    },
    batch: {
      type: Schema.Types.ObjectId,
      ref: "LabProductBatch",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "purchase",
        "consumption",
        "adjustment",
        "transfer",
        "return",
        "return_to_supplier",
        "damage",
        "expiry",
        "opening",
      ],
      required: true,
      index: true,
    },
    quantity: { type: Number, required: true },
    previousQuantity: { type: Number, required: true, min: 0 },
    newQuantity: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, required: true, min: 0 },
    batchNumber: { type: String, required: true, trim: true },
    expiryDate: { type: Date, required: true },
    referenceId: { type: String, trim: true, index: true },
    referenceType: {
      type: String,
      enum: [
        "purchase_order",
        "lab_test",
        "stock_adjustment",
        "transfer",
        "manual",
        "return",
      ],
    },
    referenceModel: { type: String, trim: true },
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier" },
    patient: { type: Schema.Types.ObjectId, ref: "Patient" },
    testName: { type: String, trim: true },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorizedBy: { type: Schema.Types.ObjectId, ref: "User" },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

labStockMovementSchema.index({ movementId: 1 });
labStockMovementSchema.index({ product: 1, createdAt: -1 });
labStockMovementSchema.index({ batch: 1, createdAt: -1 });
labStockMovementSchema.index({ type: 1, createdAt: -1 });
labStockMovementSchema.index({ referenceId: 1, referenceType: 1 });
labStockMovementSchema.index({ performedBy: 1, createdAt: -1 });

labStockMovementSchema.pre("validate", function (next) {
  if (!this.movementId) {
    const date = new Date();
    const y = date.getFullYear().toString().slice(-2);
    const m = (date.getMonth() + 1).toString().padStart(2, "0");
    const d = date.getDate().toString().padStart(2, "0");
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.movementId = `LMV${y}${m}${d}${rand}`;
  }
  next();
});

export const LabStockMovement =
  models.LabStockMovement ||
  model<ILabStockMovement>("LabStockMovement", labStockMovementSchema);