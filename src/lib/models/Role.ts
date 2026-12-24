import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const roleSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: "" },
    permissions: { type: [String], default: [] },
    isSystemRole: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type RoleDoc = InferSchemaType<typeof roleSchema> & { _id: mongoose.Types.ObjectId };
export const RoleModel: Model<RoleDoc> =
  (mongoose.models.Role as Model<RoleDoc>) || mongoose.model<RoleDoc>("Role", roleSchema);
