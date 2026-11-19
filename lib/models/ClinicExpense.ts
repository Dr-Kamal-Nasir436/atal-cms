// lib/models/ClinicExpense.ts
// Full-featured clinic expense (distinct from legacy Expense/AdminExpense).
import mongoose, { Schema, model, models } from "mongoose";

export const EXPENSE_CATEGORIES = [
  "rent",
  "electricity",
  "water",
  "internet",
  "telephone",
  "salaries",
  "medical_supplies",
  "pharmacy_purchases",
  "laboratory_supplies",
  "equipment",
  "maintenance",
  "cleaning",
  "transportation",
  "marketing",
  "other",
] as const;

export interface IClinicExpense extends mongoose.Document {
  expenseId: string;
  category: string;
  amount: number;
  date: Date;
  paymentMethod: "cash" | "card" | "bank_transfer" | "credit";
  recipient?: string;
  description: string;
  invoiceNumber?: string;
  receiptAttachment?: string;
  isRecurring: boolean;
  recurringDay?: number; // day of month
  status: "pending" | "approved" | "rejected" | "paid";
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  paidBy?: mongoose.Types.ObjectId;
  paidAt?: Date;
  rejectionReason?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const clinicExpenseSchema = new Schema<IClinicExpense>(
  {
    expenseId: { type: String, required: true, unique: true, uppercase: true },
    category: {
      type: String,
      required: true,
      enum: EXPENSE_CATEGORIES as unknown as string[],
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now, index: true },
    paymentMethod: {
      type: String,
      enum: ["cash", "card", "bank_transfer", "credit"],
      default: "cash",
    },
    recipient: { type: String, trim: true },
    description: { type: String, required: true, trim: true },
    invoiceNumber: { type: String, trim: true },
    receiptAttachment: { type: String, trim: true },
    isRecurring: { type: Boolean, default: false },
    recurringDay: { type: Number, min: 1, max: 31 },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "paid"],
      default: "pending",
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
    paidBy: { type: Schema.Types.ObjectId, ref: "User" },
    paidAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

clinicExpenseSchema.index({ date: -1 });
clinicExpenseSchema.index({ category: 1, date: -1 });
clinicExpenseSchema.index({ status: 1, date: -1 });
clinicExpenseSchema.index({ isRecurring: 1 });

clinicExpenseSchema.pre("validate", function (next) {
  if (!this.expenseId) {
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const r = Math.floor(1000 + Math.random() * 9000);
    this.expenseId = `EXP${y}${m}${r}`;
  }
  next();
});

export const ClinicExpense =
  models.ClinicExpense || model<IClinicExpense>("ClinicExpense", clinicExpenseSchema);
export { EXPENSE_CATEGORIES as CLINIC_EXPENSE_CATEGORIES };