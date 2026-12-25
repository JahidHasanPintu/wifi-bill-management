import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const allocationSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment", required: true, index: true },
    billId: { type: Schema.Types.ObjectId, ref: "Bill", required: true, index: true },
    amount: { type: Number, required: true, min: 0.01 },
  },
  { timestamps: true }
);

export type AllocationDoc = InferSchemaType<typeof allocationSchema> & { _id: mongoose.Types.ObjectId };
export const AllocationModel: Model<AllocationDoc> =
  (mongoose.models.PaymentAllocation as Model<AllocationDoc>) ||
  mongoose.model<AllocationDoc>("PaymentAllocation", allocationSchema);
