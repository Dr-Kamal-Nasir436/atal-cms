// lib/models/AttendanceRecord.ts

import mongoose, { Schema, model, models } from "mongoose";

export interface IAttendanceRecord extends mongoose.Document {
  employeeId: string;
  employeeName: string;
  date: Date;
  status: "present" | "absent" | "half_day";
  startTime: string;
  endTime: string;
  workHours: number;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const attendanceRecordSchema = new Schema<IAttendanceRecord>(
  {
    employeeId: {
      type: String,
      required: true,
      index: true,
    },
    employeeName: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ["present", "absent", "half_day"],
      default: "present",
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    workHours: {
      type: Number,
      required: true,
      min: 0,
    },
    createdBy: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

attendanceRecordSchema.index({ employeeId: 1, date: 1 }, { unique: true });
attendanceRecordSchema.index({ date: 1 });

export const AttendanceRecord =
  models.AttendanceRecord || model<IAttendanceRecord>("AttendanceRecord", attendanceRecordSchema);