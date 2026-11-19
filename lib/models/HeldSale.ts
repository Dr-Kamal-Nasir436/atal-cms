// lib/models/HeldSale.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IHeldSaleItem {
  medicine: mongoose.Types.ObjectId;
  medicineStock: mongoose.Types.ObjectId;
  name: string;
  batchNumber: string;
  expiryDate: Date;
  quantity: number;
  unitPrice: number;
  discount: number;
  taxRate: number;
}

export interface IHeldSale extends mongoose.Document {
  holdNumber: string;
  cart: IHeldSaleItem[];
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customer?: mongoose.Types.ObjectId;
  totals: {
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    total: number;
  };
  notes?: string;
  status: "held" | "retrieved" | "void";
  heldBy: mongoose.Types.ObjectId;
  cashierSession?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const heldSaleItemSchema = new Schema<IHeldSaleItem>(
  {
    medicine: { type: Schema.Types.ObjectId, ref: "Medicine", required: true },
    medicineStock: { type: Schema.Types.ObjectId, ref: "MedicineStock", required: true },
    name: { type: String, required: true },
    batchNumber: { type: String, required: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0, max: 100 },
    taxRate: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const heldSaleSchema = new Schema<IHeldSale>(
  {
    holdNumber: { type: String, required: true, unique: true, uppercase: true },
    cart: [heldSaleItemSchema],
    customerName: { type: String, default: "Walk-in Customer" },
    customerPhone: { type: String, default: "" },
    customerEmail: { type: String },
    customer: { type: Schema.Types.ObjectId, ref: "Patient" },
    totals: {
      subtotal: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      taxAmount: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    notes: { type: String },
    status: {
      type: String,
      enum: ["held", "retrieved", "void"],
      default: "held",
      index: true,
    },
    heldBy: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    cashierSession: { type: Schema.Types.ObjectId, ref: "CashierSession" },
  },
  { timestamps: true },
);

heldSaleSchema.index({ heldBy: 1, status: 1, createdAt: -1 });
heldSaleSchema.index({ status: 1, createdAt: -1 });

heldSaleSchema.pre("validate", function (next) {
  if (!this.holdNumber) {
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const day = d.getDate().toString().padStart(2, "0");
    const rand = Math.floor(100 + Math.random() * 900);
    this.holdNumber = `HOLD${y}${m}${day}${rand}`;
  }
  next();
});

export const HeldSale =
  models.HeldSale || model<IHeldSale>("HeldSale", heldSaleSchema);