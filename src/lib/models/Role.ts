import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const roleSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    nameBn: { type: String, default: "" },
    description: { type: String, default: "" },
    permissions: { type: [String], default: [] },
    isSystemRole: { type: Boolean, default: false },
  },
  { timestamps: true }
);
roleSchema.index({ tenantId: 1, slug: 1 }, { unique: true });

export type RoleDoc = InferSchemaType<typeof roleSchema> & { _id: mongoose.Types.ObjectId };
export const RoleModel: Model<RoleDoc> =
  (mongoose.models.Role as Model<RoleDoc>) || mongoose.model<RoleDoc>("Role", roleSchema);
