// lib/models/PharmacySale.ts
import mongoose, { Schema, Document, Model } from "mongoose";

export interface IPharmacySaleItem {
  medicine: mongoose.Types.ObjectId;
  medicineStock: mongoose.Types.ObjectId;
  name: string;
  batchNumber: string;
  expiryDate: Date;
  quantity: number;
  unitPrice: number;
  discount: number;
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  totalPrice: number;
  costPrice: number;
  profit: number;
}

export interface IPharmacySale extends Document {
  saleId: string;
  invoiceNumber: string;
  saleType: "pos" | "prescription" | "walkin";
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customer?: mongoose.Types.ObjectId; // Reference to Patient if registered
  items: IPharmacySaleItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balance: number;
  paymentMethod: "cash" | "card" | "insurance" | "mobile" | "credit" | "mixed";
  paymentDetails?: {
    cash?: number;
    card?: number;
    insurance?: number;
    mobile?: number;
    credit?: number;
  };
  paymentStatus: "pending" | "partial" | "paid" | "refunded";
  status: "pending" | "completed" | "cancelled" | "refunded";
  saleDate: Date;
  soldBy: mongoose.Types.ObjectId;
  finalizedAt?: Date;
  finalizedBy?: mongoose.Types.ObjectId;
  cancelledAt?: Date;
  cancelledBy?: mongoose.Types.ObjectId;
  cancelReason?: string;
  prescription?: mongoose.Types.ObjectId;
  cashierSession?: mongoose.Types.ObjectId;
  idempotencyKey?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const pharmacySaleItemSchema = new Schema<IPharmacySaleItem>(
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
    quantity: {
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
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    costPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    profit: {
      type: Number,
      required: true,
    },
  },
  { _id: false },
);

const PharmacySaleSchema = new Schema<IPharmacySale>(
  {
    saleId: {
      type: String,
      required: true,
      unique: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
    },
    saleType: {
      type: String,
      enum: ["pos", "prescription", "walkin"],
      default: "pos",
      index: true,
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
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    customer: {
      type: Schema.Types.ObjectId,
      ref: "Patient",
    },
    items: [pharmacySaleItemSchema],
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
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    amountPaid: {
      type: Number,
      required: true,
      min: 0,
    },
    balance: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ["cash", "card", "insurance", "mobile", "credit", "mixed"],
      default: "cash",
    },
    paymentDetails: {
      cash: { type: Number, default: 0, min: 0 },
      card: { type: Number, default: 0, min: 0 },
      insurance: { type: Number, default: 0, min: 0 },
      mobile: { type: Number, default: 0, min: 0 },
      credit: { type: Number, default: 0, min: 0 },
    },
    paymentStatus: {
      type: String,
      enum: ["pending", "partial", "paid", "refunded"],
      default: "pending",
    },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", "refunded"],
      default: "pending",
      index: true,
    },
    saleDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    soldBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    finalizedAt: {
      type: Date,
    },
    finalizedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    cancelReason: {
      type: String,
      trim: true,
    },
    prescription: {
      type: Schema.Types.ObjectId,
      ref: "Prescription",
    },
    cashierSession: {
      type: Schema.Types.ObjectId,
      ref: "CashierSession",
    },
    idempotencyKey: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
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

PharmacySaleSchema.index({ saleId: 1 });
PharmacySaleSchema.index({ invoiceNumber: 1 });
PharmacySaleSchema.index({ customerName: 1 });
PharmacySaleSchema.index({ customerPhone: 1 });
PharmacySaleSchema.index({ saleType: 1, saleDate: -1 });
PharmacySaleSchema.index({ status: 1 });
PharmacySaleSchema.index({ paymentStatus: 1 });
PharmacySaleSchema.index({ soldBy: 1, saleDate: -1 });
PharmacySaleSchema.index({ cashierSession: 1 });
PharmacySaleSchema.index({ prescription: 1 });

PharmacySaleSchema.pre("validate", async function (next) {
  if (!this.saleId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.saleId = `SALES${year}${month}${day}${random}`;
  }

  if (!this.invoiceNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.invoiceNumber = `INV${year}${month}${day}${random}`;
  }

  // Calculate totals if items modified
  if (this.isModified("items") || this.isNew) {
    this.subtotal = this.items.reduce((sum, item) => sum + item.totalPrice, 0);
    this.discountAmount = this.items.reduce((sum, item) => sum + item.discountAmount, 0);
    this.taxAmount = this.items.reduce((sum, item) => sum + item.taxAmount, 0);
    this.totalAmount = this.subtotal - this.discountAmount + this.taxAmount;
    this.balance = this.totalAmount - (this.amountPaid || 0);
  }

  // Update payment status
  if (this.amountPaid >= this.totalAmount) {
    this.paymentStatus = "paid";
  } else if (this.amountPaid > 0) {
    this.paymentStatus = "partial";
  } else {
    this.paymentStatus = "pending";
  }

  next();
});

const PharmacySale: Model<IPharmacySale> =
  mongoose.models.PharmacySale ||
  mongoose.model<IPharmacySale>("PharmacySale", PharmacySaleSchema);

export { PharmacySale };
export default PharmacySale;