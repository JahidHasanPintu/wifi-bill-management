import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const platformSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export type PlatformSettingDoc = InferSchemaType<typeof platformSettingSchema> & { _id: mongoose.Types.ObjectId };
export const PlatformSettingModel: Model<PlatformSettingDoc> =
  (mongoose.models.PlatformSetting as Model<PlatformSettingDoc>) || mongoose.model<PlatformSettingDoc>("PlatformSetting", platformSettingSchema);
