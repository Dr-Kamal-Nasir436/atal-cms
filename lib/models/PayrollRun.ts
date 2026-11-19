// lib/models/PayrollRun.ts
import mongoose, { Schema, model, models } from "mongoose";

export type PayComponent = {
  label: string;
  amount: number;
};

export interface IPayrollItem {
  employee: mongoose.Types.ObjectId;
  employeeId: string;
  employeeName: string;
  department?: string;
  designation?: string;
  salaryType: string;
  basicSalary: number;
  paidDays: number;
  workingDays: number;
  attendanceAdjustment: number; // +/-
  overtime: number;
  allowances: number;
  bonus: number;
  commission: number;
  commissionBase?: number; // eligible revenue used
  commissionPercent?: number;
  advances: number; // deducted
  deductions: number; // manual
  grossSalary: number;
  totalDeductions: number;
  netSalary: number;
  paidAmount: number;
  status: "pending" | "paid" | "partially_paid";
  paidAt?: Date;
  paidBy?: mongoose.Types.ObjectId;
  paymentMethod?: string;
  paymentRef?: string;
  payslipNumber?: string;
}

export interface IPayrollRun extends mongoose.Document {
  period: string; // "2026-11"
  periodStart: Date;
  periodEnd: Date;
  status: "draft" | "review" | "approved" | "paid" | "cancelled";
  items: IPayrollItem[];
  totalGross: number;
  totalAllowances: number;
  totalOvertime: number;
  totalBonus: number;
  totalCommission: number;
  totalDeductions: number;
  totalAdvances: number;
  totalNet: number;
  totalPaid: number;
  employeeCount: number;
  processedBy: mongoose.Types.ObjectId;
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  paidBy?: mongoose.Types.ObjectId;
  paidAt?: Date;
  notes?: string;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const payrollItemSchema = new Schema<IPayrollItem>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    employeeId: { type: String, required: true },
    employeeName: { type: String, required: true },
    department: { type: String },
    designation: { type: String },
    salaryType: { type: String, required: true },
    basicSalary: { type: Number, required: true, min: 0, default: 0 },
    paidDays: { type: Number, required: true, min: 0, default: 0 },
    workingDays: { type: Number, required: true, min: 0, default: 0 },
    attendanceAdjustment: { type: Number, default: 0 },
    overtime: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    commission: { type: Number, default: 0, min: 0 },
    commissionBase: { type: Number, default: 0, min: 0 },
    commissionPercent: { type: Number, default: 0, min: 0 },
    advances: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    grossSalary: { type: Number, required: true, min: 0, default: 0 },
    totalDeductions: { type: Number, required: true, min: 0, default: 0 },
    netSalary: { type: Number, required: true, min: 0, default: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ["pending", "paid", "partially_paid"],
      default: "pending",
    },
    paidAt: { type: Date },
    paidBy: { type: Schema.Types.ObjectId, ref: "User" },
    paymentMethod: { type: String },
    paymentRef: { type: String },
    payslipNumber: { type: String },
  },
  { _id: false },
);

const payrollRunSchema = new Schema<IPayrollRun>(
  {
    period: { type: String, required: true, uppercase: true, trim: true, index: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    status: {
      type: String,
      enum: ["draft", "review", "approved", "paid", "cancelled"],
      default: "draft",
      index: true,
    },
    items: [payrollItemSchema],
    totalGross: { type: Number, default: 0, min: 0 },
    totalAllowances: { type: Number, default: 0, min: 0 },
    totalOvertime: { type: Number, default: 0, min: 0 },
    totalBonus: { type: Number, default: 0, min: 0 },
    totalCommission: { type: Number, default: 0, min: 0 },
    totalDeductions: { type: Number, default: 0, min: 0 },
    totalAdvances: { type: Number, default: 0, min: 0 },
    totalNet: { type: Number, default: 0, min: 0 },
    totalPaid: { type: Number, default: 0, min: 0 },
    employeeCount: { type: Number, default: 0, min: 0 },
    processedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
    paidBy: { type: Schema.Types.ObjectId, ref: "User" },
    paidAt: { type: Date },
    notes: { type: String, trim: true },
    idempotencyKey: { type: String, trim: true, index: true, sparse: true },
  },
  { timestamps: true },
);

// One run per period (a period is locked once approved/paid)
payrollRunSchema.index({ period: 1 }, { unique: true });
payrollRunSchema.index({ status: 1, period: -1 });

export const PayrollRun =
  models.PayrollRun || model<IPayrollRun>("PayrollRun", payrollRunSchema);