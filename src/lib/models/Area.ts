import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const areaSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    nameBn: { type: String, default: "" },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export type AreaDoc = InferSchemaType<typeof areaSchema> & { _id: mongoose.Types.ObjectId };
export const AreaModel: Model<AreaDoc> =
  (mongoose.models.Area as Model<AreaDoc>) || mongoose.model<AreaDoc>("Area", areaSchema);
