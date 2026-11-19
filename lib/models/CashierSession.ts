// lib/models/CashierSession.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ICashierSession extends mongoose.Document {
  sessionId: string;
  cashier: mongoose.Types.ObjectId;
  status: "open" | "closed" | "reconciled";
  openedAt: Date;
  closedAt?: Date;
  openedBy: mongoose.Types.ObjectId;
  closedBy?: mongoose.Types.ObjectId;
  openingFloat: number;
  expectedCash: number;
  actualCash: number;
  cashDifference: number;
  totalSales: number;
  totalCashSales: number;
  totalCardSales: number;
  totalInsuranceSales: number;
  totalMobileSales: number;
  totalCreditSales: number;
  totalRefunds: number;
  totalDiscounts: number;
  transactionCount: number;
  // Cash transactions
  cashTransactions: Array<{
    txnType: "expense" | "addition" | "withdrawal";
    amount: number;
    reason: string;
    performedBy: mongoose.Types.ObjectId;
    createdAt: Date;
  }>;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const cashierSessionSchema = new Schema<ICashierSession>(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    cashier: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["open", "closed", "reconciled"],
      default: "open",
      index: true,
    },
    openedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    closedAt: {
      type: Date,
    },
    openedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    closedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    openingFloat: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    expectedCash: {
      type: Number,
      default: 0,
    },
    actualCash: {
      type: Number,
      default: 0,
    },
    cashDifference: {
      type: Number,
      default: 0,
    },
    totalSales: {
      type: Number,
      default: 0,
    },
    totalCashSales: {
      type: Number,
      default: 0,
    },
    totalCardSales: {
      type: Number,
      default: 0,
    },
    totalInsuranceSales: {
      type: Number,
      default: 0,
    },
    totalMobileSales: {
      type: Number,
      default: 0,
    },
    totalCreditSales: {
      type: Number,
      default: 0,
    },
    totalRefunds: {
      type: Number,
      default: 0,
    },
    totalDiscounts: {
      type: Number,
      default: 0,
    },
    transactionCount: {
      type: Number,
      default: 0,
    },
    // Cash transactions (expenses, additions, withdrawals)
    cashTransactions: {
      type: [{
        txnType: { type: String, enum: ["expense", "addition", "withdrawal"], required: true },
        amount: { type: Number, required: true, min: 0 },
        reason: { type: String, required: true },
        performedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
        createdAt: { type: Date, default: Date.now },
      }],
      default: [],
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

cashierSessionSchema.index({ sessionId: 1 });
cashierSessionSchema.index({ cashier: 1, status: 1 });
cashierSessionSchema.index({ openedAt: -1 });
cashierSessionSchema.index({ status: 1 });

cashierSessionSchema.pre("validate", function (next) {
  if (!this.sessionId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const day = date.getDate().toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.sessionId = `CSH${year}${month}${day}${random}`;
  }
  next();
});

export const CashierSession =
  models.CashierSession || model<ICashierSession>("CashierSession", cashierSessionSchema);