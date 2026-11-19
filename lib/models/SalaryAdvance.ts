// lib/models/SalaryAdvance.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface ISalaryAdvance extends mongoose.Document {
  advanceId: string;
  employee: mongoose.Types.ObjectId;
  employeeId: string;
  employeeName: string;
  amount: number;
  date: Date;
  reason?: string;
  status: "pending" | "approved" | "rejected" | "recovered";
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  recoveredAmount: number;
  recoveredInPeriod?: string;
  requestedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const salaryAdvanceSchema = new Schema<ISalaryAdvance>(
  {
    advanceId: { type: String, required: true, unique: true, uppercase: true },
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    employeeId: { type: String, required: true },
    employeeName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    date: { type: Date, required: true, default: Date.now },
    reason: { type: String, trim: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "recovered"],
      default: "pending",
      index: true,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: { type: Date },
    recoveredAmount: { type: Number, default: 0, min: 0 },
    recoveredInPeriod: { type: String },
    requestedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

salaryAdvanceSchema.index({ employee: 1, status: 1 });

salaryAdvanceSchema.pre("validate", function (next) {
  if (!this.advanceId) {
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = (d.getMonth() + 1).toString().padStart(2, "0");
    const r = Math.floor(1000 + Math.random() * 9000);
    this.advanceId = `ADV${y}${m}${r}`;
  }
  next();
});

export const SalaryAdvance =
  models.SalaryAdvance || model<ISalaryAdvance>("SalaryAdvance", salaryAdvanceSchema);