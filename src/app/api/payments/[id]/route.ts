import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AllocationModel } from "@/lib/models/PaymentAllocation";
import { BillModel } from "@/lib/models/Bill";
import { PaymentModel } from "@/lib/models/Payment";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { SettingModel } from "@/lib/models/Setting";
import { fail, ok, parseId, serialize } from "@/lib/utils/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAuth("payments.view");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid payment ID"), 400);
    await connectDB();

    const [payment, allocations, settings] = await Promise.all([
      PaymentModel.findById(id).lean(),
      AllocationModel.find({ paymentId: id }).lean(),
      SettingModel.findOne({ key: "general" }).lean(),
    ]);
    if (!payment) return fail(new Error("Payment not found"), 404);

    return ok(
      serialize({
        payment: { ...payment, _id: String(payment._id) },
        allocations: allocations.map((a) => ({ ...a, _id: String(a._id) })),
        business: settings?.value || {},
      })
    );
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("payments.reverse");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid payment ID"), 400);
    await connectDB();
    const body = await request.json();
    if (body.action !== "reverse" || !body.reason) {
      return fail(new Error("Reversal reason is required"), 400);
    }

    const payment = await PaymentModel.findById(id);
    if (!payment) return fail(new Error("Payment not found"), 404);
    if (payment.status === "reversed") return fail(new Error("Payment already reversed"), 400);

    const allocations = await AllocationModel.find({ paymentId: payment._id });
    for (const a of allocations) {
      const bill = await BillModel.findById(a.billId);
      if (!bill) continue;
      bill.paidAmount = Math.max(0, Number(bill.paidAmount || 0) - a.amount);
      bill.balance = Number((bill.totalAmount - bill.paidAmount).toFixed(2));
      bill.status =
        bill.balance <= 0 ? "paid" : bill.dueDate < new Date() ? "overdue" : "partial";
      await bill.save();
    }

    payment.status = "reversed";
    payment.reversalReason = body.reason;
    payment.reversedBy = new Types.ObjectId(user.id);
    await payment.save();

    await AuditLogModel.create({
      actorUserId: new Types.ObjectId(user.id),
      action: "payments.reverse",
      entityType: "Payment",
      entityId: id,
      meta: { receiptNo: payment.receiptNo, reason: body.reason, amount: payment.amount },
    });

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
