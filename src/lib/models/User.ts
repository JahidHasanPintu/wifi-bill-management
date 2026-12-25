import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const userSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, unique: true },
    phone: { type: String, default: "" },
    passwordHash: { type: String, required: true, select: false },
    roleIds: [{ type: Schema.Types.ObjectId, ref: "Role" }],
    assignedAreaIds: [{ type: Schema.Types.ObjectId, ref: "Area" }],
    isActive: { type: Boolean, default: true },
    isTenantOwner: { type: Boolean, default: false },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);
userSchema.index({ tenantId: 1, email: 1 });

export type UserDoc = InferSchemaType<typeof userSchema> & { _id: mongoose.Types.ObjectId };
export const UserModel: Model<UserDoc> =
  (mongoose.models.User as Model<UserDoc>) || mongoose.model<UserDoc>("User", userSchema);
