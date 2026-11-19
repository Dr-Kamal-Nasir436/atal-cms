// lib/models/StockMovement.ts
import mongoose, { Schema, model, models } from "mongoose";

export type StockMovementType = 
  | "purchase"
  | "sale"
  | "dispense"
  | "return"
  | "adjustment"
  | "transfer"
  | "damage"
  | "expiry"
  | "opening";

export interface IStockMovement extends mongoose.Document {
  movementId: string;
  medicine: mongoose.Types.ObjectId;
  medicineStock: mongoose.Types.ObjectId;
  type: StockMovementType;
  quantity: number;
  previousQuantity: number;
  newQuantity: number;
  unitCost: number;
  sellingPrice: number;
  referenceId?: string;
  referenceType?: "purchase_order" | "pharmacy_sale" | "prescription" | "stock_adjustment" | "transfer" | "manual";
  referenceModel?: string;
  batchNumber: string;
  expiryDate: Date;
  supplier?: mongoose.Types.ObjectId;
  customer?: string;
  performedBy: mongoose.Types.ObjectId;
  authorizedBy?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
}

const stockMovementSchema = new Schema<IStockMovement>(
  {
    movementId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    medicine: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
      index: true,
    },
    medicineStock: {
      type: Schema.Types.ObjectId,
      ref: "MedicineStock",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "purchase",
        "sale",
        "dispense",
        "return",
        "adjustment",
        "transfer",
        "damage",
        "expiry",
        "opening",
      ],
      required: true,
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    previousQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    newQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unitCost: {
      type: Number,
      required: true,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    referenceId: {
      type: String,
      trim: true,
      index: true,
    },
    referenceType: {
      type: String,
      enum: [
        "purchase_order",
        "pharmacy_sale",
        "prescription",
        "stock_adjustment",
        "transfer",
        "manual",
      ],
    },
    referenceModel: {
      type: String,
      trim: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
    },
    customer: {
      type: String,
      trim: true,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    authorizedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

stockMovementSchema.index({ movementId: 1 });
stockMovementSchema.index({ medicine: 1, createdAt: -1 });
stockMovementSchema.index({ type: 1, createdAt: -1 });
stockMovementSchema.index({ referenceId: 1, referenceType: 1 });
stockMovementSchema.index({ performedBy: 1, createdAt: -1 });
stockMovementSchema.index({ batchNumber: 1 });

stockMovementSchema.pre("validate", function (next) {
  if (!this.movementId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.movementId = `MOV${year}${month}${day}${random}`;
  }
  next();
});

export const StockMovement =
  models.StockMovement || model<IStockMovement>("StockMovement", stockMovementSchema);