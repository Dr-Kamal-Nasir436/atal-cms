// lib/models/AdminApprovalRequest.ts

import mongoose, { Schema, model, models, Document } from "mongoose";

export type AdminApprovalStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

export interface IAdminApprovalRequest extends Document {
  requesterId: mongoose.Types.ObjectId;
  requesterName: string;
  requesterEmail: string;
  requestedName: string;
  requestedEmail: string;
  requestedUsername: string;
  requestedPhone: string;
  requestedRole: string;
  requestedDepartment?: string;
  requestedDesignation?: string;
  requestedNotes?: string;
  status: AdminApprovalStatus;
  approverId?: mongoose.Types.ObjectId;
  approverName?: string;
  approverEmail?: string;
  approvalReason?: string;
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
  decisionAt?: Date;
  linkedUserId?: mongoose.Types.ObjectId;
}

const adminApprovalRequestSchema = new Schema<IAdminApprovalRequest>(
  {
    requesterId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requesterName: {
      type: String,
      required: true,
      trim: true,
    },
    requesterEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    requestedName: {
      type: String,
      required: true,
      trim: true,
    },
    requestedEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    requestedUsername: {
      type: String,
      required: true,
      trim: true,
    },
    requestedPhone: {
      type: String,
      required: true,
      trim: true,
    },
    requestedRole: {
      type: String,
      required: true,
      enum: ["admin"],
    },
    requestedDepartment: {
      type: String,
      trim: true,
    },
    requestedDesignation: {
      type: String,
      trim: true,
    },
    requestedNotes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "cancelled"],
      default: "pending",
    },
    approverId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approverName: {
      type: String,
      trim: true,
    },
    approverEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },
    approvalReason: {
      type: String,
      trim: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    decisionAt: {
      type: Date,
    },
    linkedUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  },
);

// Indexes for efficient querying
adminApprovalRequestSchema.index({ status: 1, createdAt: -1 });
adminApprovalRequestSchema.index({ requesterId: 1 });
adminApprovalRequestSchema.index({ requestedEmail: 1 });
adminApprovalRequestSchema.index({ requestedUsername: 1 });
adminApprovalRequestSchema.index({ linkedUserId: 1 });

export const AdminApprovalRequest =
  models.AdminApprovalRequest ||
  model<IAdminApprovalRequest>(
    "AdminApprovalRequest",
    adminApprovalRequestSchema,
  );
