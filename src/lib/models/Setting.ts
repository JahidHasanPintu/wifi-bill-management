import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const settingSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    key: { type: String, required: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);
settingSchema.index({ tenantId: 1, key: 1 }, { unique: true });

export type SettingDoc = InferSchemaType<typeof settingSchema> & { _id: mongoose.Types.ObjectId };
export const SettingModel: Model<SettingDoc> =
  (mongoose.models.Setting as Model<SettingDoc>) || mongoose.model<SettingDoc>("Setting", settingSchema);
