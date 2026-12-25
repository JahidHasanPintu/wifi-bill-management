import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const tenantSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    ownerEmail: { type: String, required: true, lowercase: true, trim: true },
    ownerPhone: { type: String, default: "" },
    status: { type: String, enum: ["active", "suspended"], default: "active", index: true },
    subscriptionStatus: {
      type: String,
      enum: ["trial", "active", "expired", "suspended"],
      default: "trial",
      index: true,
    },
    plan: { type: String, enum: ["monthly", "yearly", "trial"], default: "trial" },
    trialEndsAt: { type: Date, default: null },
    subscriptionEndsAt: { type: Date, default: null, index: true },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export type TenantDoc = InferSchemaType<typeof tenantSchema> & { _id: mongoose.Types.ObjectId };
export const TenantModel: Model<TenantDoc> =
  (mongoose.models.Tenant as Model<TenantDoc>) || mongoose.model<TenantDoc>("Tenant", tenantSchema);
