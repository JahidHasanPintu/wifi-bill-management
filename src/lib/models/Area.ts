import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const areaSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, default: "" },
    code: { type: String, required: true, uppercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
areaSchema.index({ tenantId: 1, code: 1 }, { unique: true });

export type AreaDoc = InferSchemaType<typeof areaSchema> & { _id: mongoose.Types.ObjectId };
export const AreaModel: Model<AreaDoc> =
  (mongoose.models.Area as Model<AreaDoc>) || mongoose.model<AreaDoc>("Area", areaSchema);
