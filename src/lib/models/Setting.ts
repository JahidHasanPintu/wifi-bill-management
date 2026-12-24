import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const settingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

export type SettingDoc = InferSchemaType<typeof settingSchema> & { _id: mongoose.Types.ObjectId };
export const SettingModel: Model<SettingDoc> =
  (mongoose.models.Setting as Model<SettingDoc>) || mongoose.model<SettingDoc>("Setting", settingSchema);
