// lib/models/LabProductBatch.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ILabProductBatch extends mongoose.Document {
  batchNumber: string;
  lotNumber?: string;
  product: mongoose.Types.ObjectId;
  supplier?: mongoose.Types.ObjectId;
  purchaseOrder?: mongoose.Types.ObjectId;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  originalQuantity: number;
  unitCost: number;
  sellingPrice?: number;
  manufactureDate?: Date;
  expiryDate: Date;
  receivedDate: Date;
  receivedBy: mongoose.Types.ObjectId;
  location?: string;
  openDate?: Date;
  status:
    | "available"
    | "partial"
    | "depleted"
    | "expired"
    | "quarantine"
    | "damaged";
  qcStatus: "pending" | "passed" | "failed" | "not_required";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const labProductBatchSchema = new Schema<ILabProductBatch>(
  {
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    lotNumber: { type: String, trim: true },
    product: {
      type: Schema.Types.ObjectId,
      ref: "LabProduct",
      required: true,
      index: true,
    },
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      index: true,
    },
    purchaseOrder: {
      type: Schema.Types.ObjectId,
      ref: "LabPurchaseOrder",
    },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    availableQuantity: { type: Number, default: 0, min: 0 },
    originalQuantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, min: 0 },
    manufactureDate: { type: Date },
    expiryDate: { type: Date, required: true, index: true },
    receivedDate: { type: Date, required: true, default: Date.now },
    receivedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    location: { type: String, trim: true },
    openDate: { type: Date },
    status: {
      type: String,
      enum: [
        "available",
        "partial",
        "depleted",
        "expired",
        "quarantine",
        "damaged",
      ],
      default: "available",
      index: true,
    },
    qcStatus: {
      type: String,
      enum: ["pending", "passed", "failed", "not_required"],
      default: "not_required",
      index: true,
    },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

labProductBatchSchema.index({ product: 1, expiryDate: 1, status: 1 });
labProductBatchSchema.index({ product: 1, availableQuantity: 1 });
labProductBatchSchema.index({ expiryDate: 1, status: 1 });
labProductBatchSchema.index({ batchNumber: 1, product: 1 }, { unique: true });
labProductBatchSchema.index({ supplier: 1, receivedDate: -1 });

labProductBatchSchema.virtual("isLowStock").get(function () {
  return this.availableQuantity <= 20;
});

labProductBatchSchema.virtual("daysToExpiry").get(function () {
  const diff = this.expiryDate.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

labProductBatchSchema.pre("save", function (next) {
  this.availableQuantity = this.quantity - this.reservedQuantity;
  const now = new Date();
  if (this.status === "quarantine" || this.status === "damaged") {
    // preserve manual holds
  } else if (this.expiryDate < now) {
    this.status = "expired";
  } else if (this.availableQuantity === 0) {
    this.status = "depleted";
  } else if (this.availableQuantity < this.quantity) {
    this.status = "partial";
  } else {
    this.status = "available";
  }
  next();
});

export const LabProductBatch =
  models.LabProductBatch ||
  model<ILabProductBatch>("LabProductBatch", labProductBatchSchema);