// lib/models/MedicineCategory.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IMedicineCategory extends mongoose.Document {
  categoryId: string;
  name: string;
  nameDari?: string;
  namePashto?: string;
  description?: string;
  /** Stable therapeutic-area code (e.g. "ANTI_INFECTIVE"). Groups categories in the UI. */
  groupCode?: string;
  /** Therapeutic-area display name (e.g. "Anti-infective Medicines"). */
  groupName?: string;
  parentCategory?: mongoose.Types.ObjectId;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const medicineCategorySchema = new Schema<IMedicineCategory>(
  {
    categoryId: {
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
    description: {
      type: String,
      trim: true,
    },
    groupCode: {
      type: String,
      trim: true,
    },
    groupName: {
      type: String,
      trim: true,
    },
    parentCategory: {
      type: Schema.Types.ObjectId,
      ref: "MedicineCategory",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

medicineCategorySchema.index({ categoryId: 1 });
medicineCategorySchema.index({ groupCode: 1 });
medicineCategorySchema.index({ name: 1 });
medicineCategorySchema.index({ parentCategory: 1 });
medicineCategorySchema.index({ isActive: 1 });

medicineCategorySchema.pre("validate", function (next) {
  if (!this.categoryId) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const random = Math.floor(1000 + Math.random() * 9000);
    this.categoryId = `CAT${year}${month}${random}`;
  }
  next();
});

export const MedicineCategory =
  models.MedicineCategory || model<IMedicineCategory>("MedicineCategory", medicineCategorySchema);