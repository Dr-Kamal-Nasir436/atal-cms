// lib/models/Supplier.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ISupplier extends mongoose.Document {
  supplierId: string;
  name: string;
  nameDari?: string;
  namePashto?: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  address?: string;
  city?: string;
  country?: string;
  taxNumber?: string;
  paymentTerms?: number; // days
  creditLimit?: number;
  currentBalance: number;
  isActive: boolean;
  // "pharmacy" (default) or "laboratory" — lets both modules share one supplier catalog
  category?: "pharmacy" | "laboratory" | "general";
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const supplierSchema = new Schema<ISupplier>(
  {
    supplierId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    name: {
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
    contactPerson: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    address: {
      type: String,
      trim: true,
    },
    city: {
      type: String,
      trim: true,
    },
    country: {
      type: String,
      trim: true,
    },
    taxNumber: {
      type: String,
      trim: true,
    },
    paymentTerms: {
      type: Number,
      default: 30,
      min: 0,
    },
    creditLimit: {
      type: Number,
      default: 0,
      min: 0,
    },
    currentBalance: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    category: {
      type: String,
      enum: ["pharmacy", "laboratory", "general"],
      default: "pharmacy",
      index: true,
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

supplierSchema.index({ supplierId: 1 });
supplierSchema.index({ name: 1 });
supplierSchema.index({ phone: 1 });
supplierSchema.index({ isActive: 1 });
supplierSchema.index({ currentBalance: 1 });

supplierSchema.pre("validate", function (next) {
  if (!this.supplierId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.supplierId = `SUP${year}${month}${random}`;
  }
  next();
});

export const Supplier = models.Supplier || model<ISupplier>("Supplier", supplierSchema);