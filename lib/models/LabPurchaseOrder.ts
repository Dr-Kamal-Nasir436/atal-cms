// lib/models/LabPurchaseOrder.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ILabPurchaseOrderItem {
  product: mongoose.Types.ObjectId;
  name?: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  receivedQuantity: number;
  status: "pending" | "partial" | "received" | "cancelled";
}

export interface ILabPurchaseOrder extends mongoose.Document {
  orderId: string;
  supplier: mongoose.Types.ObjectId;
  invoiceNumber?: string;
  status: "draft" | "ordered" | "partial" | "received" | "cancelled";
  orderDate: Date;
  expectedDeliveryDate?: Date;
  receivedDate?: Date;
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  paymentStatus: "unpaid" | "partial" | "paid";
  items: ILabPurchaseOrderItem[];
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  receivedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<ILabPurchaseOrderItem>(
  {
    product: {
      type: Schema.Types.ObjectId,
      ref: "LabProduct",
      required: true,
    },
    name: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitCost: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, required: true, min: 0 },
    receivedQuantity: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["pending", "partial", "received", "cancelled"],
      default: "pending",
    },
  },
  { _id: false },
);

const labPurchaseOrderSchema = new Schema<ILabPurchaseOrder>(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    supplier: {
      type: Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    invoiceNumber: { type: String, trim: true },
    status: {
      type: String,
      enum: ["draft", "ordered", "partial", "received", "cancelled"],
      default: "draft",
      index: true,
    },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
    expectedDeliveryDate: { type: Date },
    receivedDate: { type: Date },
    subtotal: { type: Number, required: true, min: 0, default: 0 },
    taxAmount: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0, default: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    balance: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "partial", "paid"],
      default: "unpaid",
    },
    items: [itemSchema],
    notes: { type: String, trim: true },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receivedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

labPurchaseOrderSchema.index({ orderId: 1 });
labPurchaseOrderSchema.index({ supplier: 1, status: 1 });
labPurchaseOrderSchema.index({ orderDate: -1 });
labPurchaseOrderSchema.index({ status: 1 });

labPurchaseOrderSchema.pre("validate", function (next) {
  if (!this.orderId) {
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const rand = Math.floor(1000 + Math.random() * 9000);
    this.orderId = `LPO${y}${m}${rand}`;
  }
  if (this.items && this.items.length) {
    this.subtotal = this.items.reduce((s, i) => s + i.totalCost, 0);
    this.totalAmount =
      this.subtotal + (this.taxAmount || 0) - (this.discountAmount || 0);
    this.balance = this.totalAmount - (this.paidAmount || 0);
  }
  if (this.balance <= 0 && this.totalAmount > 0) {
    this.paymentStatus = "paid";
  } else if (this.paidAmount > 0) {
    this.paymentStatus = "partial";
  } else {
    this.paymentStatus = "unpaid";
  }
  next();
});

export const LabPurchaseOrder =
  models.LabPurchaseOrder ||
  model<ILabPurchaseOrder>("LabPurchaseOrder", labPurchaseOrderSchema);