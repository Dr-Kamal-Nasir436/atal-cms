// lib/models/GenericMedicineSynonym.ts
import mongoose, { Schema, model, models } from "mongoose";

export interface IGenericMedicineSynonym extends mongoose.Document {
  genericMedicine: mongoose.Types.ObjectId;
  synonym: string;
  lang?: "en" | "dari" | "pashto";
  createdAt: Date;
  updatedAt: Date;
}

const genericMedicineSynonymSchema = new Schema<IGenericMedicineSynonym>(
  {
    genericMedicine: {
      type: Schema.Types.ObjectId,
      ref: "GenericMedicine",
      required: true,
      index: true,
    },
    synonym: {
      type: String,
      required: true,
      trim: true,
    },
    lang: {
      type: String,
      enum: ["en", "dari", "pashto"],
    },
  },
  {
    timestamps: true,
  },
);

genericMedicineSynonymSchema.index({ synonym: 1 });
genericMedicineSynonymSchema.index({ genericMedicine: 1, synonym: 1 });

export const GenericMedicineSynonym =
  models.GenericMedicineSynonym ||
  model<IGenericMedicineSynonym>(
    "GenericMedicineSynonym",
    genericMedicineSynonymSchema,
  );