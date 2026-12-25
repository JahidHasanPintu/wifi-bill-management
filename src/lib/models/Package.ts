import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const packageSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    speedLabel: { type: String, required: true, trim: true },
    monthlyPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type PackageDoc = InferSchemaType<typeof packageSchema> & { _id: mongoose.Types.ObjectId };
export const PackageModel: Model<PackageDoc> =
  (mongoose.models.Package as Model<PackageDoc>) || mongoose.model<PackageDoc>("Package", packageSchema);
