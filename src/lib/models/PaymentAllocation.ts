import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const allocationSchema = new Schema(
  {
    paymentId: { type: Schema.Types.ObjectId, ref: "Payment", required: true, index: true },
    billId: { type: Schema.Types.ObjectId, ref: "Bill", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

export type AllocationDoc = InferSchemaType<typeof allocationSchema> & { _id: mongoose.Types.ObjectId };
export const AllocationModel: Model<AllocationDoc> =
  (mongoose.models.Allocation as Model<AllocationDoc>) ||
  mongoose.model<AllocationDoc>("Allocation", allocationSchema);
