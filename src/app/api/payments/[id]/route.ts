import { Types } from "mongoose";
import { requireAuth, tenantFilter, tenantObjId } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AllocationModel } from "@/lib/models/PaymentAllocation";
import { BillModel } from "@/lib/models/Bill";
import { PaymentModel } from "@/lib/models/Payment";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok, parseId, serialize } from "@/lib/utils/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("payments.view");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid payment ID"), 400);
    await connectDB();
    const tf = tenantFilter(user);
    const payment = await PaymentModel.findOne({ _id: id, ...tf }).lean();
    if (!payment) return fail(new Error("Payment not found"), 404);
    const allocations = await AllocationModel.find({ paymentId: payment._id, ...tf }).lean();
    const bills = await BillModel.find({ _id: { $in: allocations.map((a) => a.billId) }, ...tf }, { period: 1 }).lean();
    const billMap = new Map(bills.map((b) => [String(b._id), b.period]));
    return ok(serialize({ payment: { ...payment, _id: String(payment._id) }, allocations: allocations.map((a) => ({ ...a, _id: String(a._id), period: billMap.get(String(a.billId)) || "—" })) }));
  } catch (error) { return fail(error); }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("payments.reverse");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid payment ID"), 400);
    await connectDB();
    const tf = tenantFilter(user);
    const t = tenantObjId(user);
    const payment = await PaymentModel.findOne({ _id: id, ...tf });
    if (!payment) return fail(new Error("Payment not found"), 404);
    if (payment.status === "reversed") return fail(new Error("Payment is already reversed"), 400);
    const body = await request.json().catch(() => ({}));
    const allocations = await AllocationModel.find({ paymentId: payment._id, ...tf }).lean();
    for (const alloc of allocations) {
      const bill = await BillModel.findOne({ _id: alloc.billId, ...tf });
      if (!bill) continue;
      bill.paidAmount = Math.max(0, bill.paidAmount - alloc.amount);
      bill.balance = Math.min(bill.totalAmount, bill.balance + alloc.amount);
      bill.status = bill.balance <= 0 ? "paid" : bill.dueDate < new Date() ? "overdue" : bill.paidAmount > 0 ? "partial" : "unpaid";
      await bill.save();
    }
    payment.status = "reversed";
    payment.reversalReason = String((body as { reason?: string }).reason || "Reversed by admin");
    payment.reversedBy = new Types.ObjectId(user.id);
    await payment.save();
    await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(user.id), action: "payments.reverse", entityType: "Payment", entityId: id, meta: { receiptNo: payment.receiptNo, amount: payment.amount } });
    return ok({ success: true });
  } catch (error) { return fail(error); }
}
