// lib/models/MedicineStock.ts
import mongoose, { Schema, Types, model } from "mongoose";

export interface IMedicineStock {
  _id: Types.ObjectId;
  medicine: Types.ObjectId;
  batchNumber: string;
  lotNumber?: string;
  expiryDate: Date;
  manufactureDate?: Date;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  unitCost: number;
  sellingPrice: number;
  supplier: Types.ObjectId;
  purchaseOrder?: Types.ObjectId;
  location?: string;
  status: "available" | "reserved" | "partial" | "depleted" | "expired" | "damaged" | "returned";
  notes?: string;
  receivedDate: Date;
  receivedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const medicineStockSchema = new Schema<IMedicineStock>(
  {
    medicine: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    lotNumber: {
      type: String,
      trim: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    manufactureDate: {
      type: Date,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    availableQuantity: {
      type: Number,
      default: 0,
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
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    purchaseOrder: {
      type: Schema.Types.ObjectId,
      ref: "PurchaseOrder",
    },
    location: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["available", "reserved", "partial", "depleted", "expired", "damaged", "returned"],
      default: "available",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    receivedDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    receivedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

medicineStockSchema.virtual("remainingPercentage").get(function () {
  if (this.quantity === 0) return 0;
  return (this.availableQuantity / this.quantity) * 100;
});

medicineStockSchema.virtual("isLowStock").get(function () {
  return this.availableQuantity <= 20;
});

medicineStockSchema.virtual("isExpiringSoon").get(function () {
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
  return this.expiryDate <= thirtyDaysFromNow;
});

medicineStockSchema.virtual("daysToExpiry").get(function () {
  const diffTime = this.expiryDate.getTime() - Date.now();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Compound indexes for FEFO queries
medicineStockSchema.index({ medicine: 1, expiryDate: 1, status: 1 });
medicineStockSchema.index({ medicine: 1, availableQuantity: 1 });
medicineStockSchema.index({ expiryDate: 1, status: 1 });
medicineStockSchema.index({ supplier: 1, receivedDate: -1 });
medicineStockSchema.index({ batchNumber: 1, medicine: 1 }, { unique: true });

medicineStockSchema.pre("save", function (next) {
  this.availableQuantity = this.quantity - this.reservedQuantity;
  
  const now = new Date();
  const isExpired = this.expiryDate < now;
  const isDepleted = this.availableQuantity === 0;
  const isPartial = this.availableQuantity > 0 && this.availableQuantity < this.quantity;

  if (isExpired) {
    this.status = "expired";
  } else if (isDepleted) {
    this.status = "depleted";
  } else if (isPartial) {
    this.status = "partial";
  } else if (this.status !== "reserved" && this.status !== "damaged" && this.status !== "returned") {
    this.status = "available";
  }
  
  next();
});

export const MedicineStock =
  mongoose.models.MedicineStock ||
  model<IMedicineStock>("MedicineStock", medicineStockSchema);