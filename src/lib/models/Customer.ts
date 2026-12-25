import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const customerSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    wifiId: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    phoneIntl: { type: String, required: true, index: true },
    alternatePhone: { type: String, default: "" },
    address: { type: String, required: true, trim: true },
    areaId: { type: Schema.Types.ObjectId, ref: "Area", required: true, index: true },
    packageId: { type: Schema.Types.ObjectId, ref: "Package", default: null },
    monthlyCharge: { type: Number, required: true, min: 0 },
    connectionDate: { type: Date, default: Date.now },
    dueDay: { type: Number, default: 10, min: 1, max: 28 },
    status: {
      type: String,
      enum: ["active", "suspended", "disconnected", "pending"],
      default: "active",
      index: true,
    },
    assignedCollectorId: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    followUpStatus: {
      type: String,
      enum: ["none", "contacted", "promise", "dispute", "no_response"],
      default: "none",
    },
    nextFollowUpAt: { type: Date, default: null },
    notes: { type: String, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

customerSchema.index({ tenantId: 1, wifiId: 1 }, { unique: true });
customerSchema.index({ tenantId: 1, name: "text", wifiId: "text", phone: "text", phoneIntl: "text" });

export type CustomerDoc = InferSchemaType<typeof customerSchema> & { _id: mongoose.Types.ObjectId };
export const CustomerModel: Model<CustomerDoc> =
  (mongoose.models.Customer as Model<CustomerDoc>) ||
  mongoose.model<CustomerDoc>("Customer", customerSchema);
