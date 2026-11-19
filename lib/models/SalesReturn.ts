// lib/models/SalesReturn.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ISalesReturnItem {
  medicine: mongoose.Types.ObjectId;
  medicineStock: mongoose.Types.ObjectId;
  name: string;
  batchNumber: string;
  expiryDate: Date;
  originalQuantity: number;
  returnQuantity: number;
  unitPrice: number;
  discount: number;
  discountAmount: number;
  taxAmount: number;
  totalRefund: number;
  reason: "damaged" | "expired" | "wrong_item" | "patient_return" | "over_dispensed" | "other";
  condition: "good" | "damaged" | "expired" | "opened";
  restock: boolean;
}

export interface ISalesReturn extends mongoose.Document {
  returnId: string;
  originalSale: mongoose.Types.ObjectId;
  originalInvoiceNumber: string;
  returnType: "full" | "partial";
  items: ISalesReturnItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalRefund: number;
  refundMethod: "cash" | "card" | "credit_note" | "original";
  refundStatus: "pending" | "completed" | "rejected";
  refundedAt?: Date;
  refundedBy?: mongoose.Types.ObjectId;
  customerName: string;
  customerPhone: string;
  reason: string;
  notes?: string;
  processedBy: mongoose.Types.ObjectId;
  authorizedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const salesReturnItemSchema = new Schema<ISalesReturnItem>(
  {
    medicine: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    medicineStock: {
      type: Schema.Types.ObjectId,
      ref: "MedicineStock",
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    batchNumber: {
      type: String,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    originalQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    returnQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRefund: {
      type: Number,
      required: true,
      min: 0,
    },
    reason: {
      type: String,
      enum: ["damaged", "expired", "wrong_item", "patient_return", "over_dispensed", "other"],
      required: true,
    },
    condition: {
      type: String,
      enum: ["good", "damaged", "expired", "opened"],
      required: true,
    },
    restock: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false },
);

const salesReturnSchema = new Schema<ISalesReturn>(
  {
    returnId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    originalSale: {
      type: Schema.Types.ObjectId,
      ref: "PharmacySale",
      required: true,
      index: true,
    },
    originalInvoiceNumber: {
      type: String,
      required: true,
    },
    returnType: {
      type: String,
      enum: ["full", "partial"],
      default: "partial",
    },
    items: [salesReturnItemSchema],
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRefund: {
      type: Number,
      required: true,
      min: 0,
    },
    refundMethod: {
      type: String,
      enum: ["cash", "card", "credit_note", "original"],
      default: "original",
    },
    refundStatus: {
      type: String,
      enum: ["pending", "completed", "rejected"],
      default: "pending",
    },
    refundedAt: {
      type: Date,
    },
    refundedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    processedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    authorizedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

salesReturnSchema.index({ returnId: 1 });
salesReturnSchema.index({ originalSale: 1 });
salesReturnSchema.index({ processedBy: 1, createdAt: -1 });
salesReturnSchema.index({ refundStatus: 1 });
salesReturnSchema.index({ createdAt: -1 });

salesReturnSchema.pre("validate", function (next) {
  if (!this.returnId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.returnId = `RET${year}${month}${day}${random}`;
  }

  // Calculate totals
  if (this.items && this.items.length > 0) {
    this.subtotal = this.items.reduce((sum, item) => sum + item.unitPrice * item.returnQuantity, 0);
    this.discountAmount = this.items.reduce((sum, item) => sum + item.discountAmount, 0);
    this.taxAmount = this.items.reduce((sum, item) => sum + item.taxAmount, 0);
    this.totalRefund = this.subtotal - this.discountAmount + this.taxAmount;
  }

  next();
});

export const SalesReturn =
  models.SalesReturn || model<ISalesReturn>("SalesReturn", salesReturnSchema);