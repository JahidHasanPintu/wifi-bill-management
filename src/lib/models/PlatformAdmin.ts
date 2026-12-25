import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const platformAdminSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export type PlatformAdminDoc = InferSchemaType<typeof platformAdminSchema> & { _id: mongoose.Types.ObjectId };
export const PlatformAdminModel: Model<PlatformAdminDoc> =
  (mongoose.models.PlatformAdmin as Model<PlatformAdminDoc>) || mongoose.model<PlatformAdminDoc>("PlatformAdmin", platformAdminSchema);
