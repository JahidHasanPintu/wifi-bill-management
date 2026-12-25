import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { CustomerModel } from "@/lib/models/Customer";
import { BillModel } from "@/lib/models/Bill";
import { PaymentModel } from "@/lib/models/Payment";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { id } = await params;
    const tenant = await TenantModel.findById(id).lean();
    if (!tenant) return fail(new Error("Tenant not found"), 404);
    const tf = { tenantId: tenant._id };
    const [customers, billsAgg, payAgg, paymentsCount] = await Promise.all([
      CustomerModel.countDocuments({ ...tf, archivedAt: null }),
      BillModel.aggregate([{ $match: { ...tf, status: { $ne: "void" } } }, { $group: { _id: null, billed: { $sum: "$totalAmount" }, due: { $sum: "$balance" } } }]),
      PaymentModel.aggregate([{ $match: { ...tf, status: "posted" } }, { $group: { _id: null, total: { $sum: "$amount" } } }]),
      PaymentModel.countDocuments({ ...tf, status: "posted" }),
    ]);
    const billed = billsAgg[0]?.billed || 0;
    const due = billsAgg[0]?.due || 0;
    const collected = payAgg[0]?.total || 0;
    return ok(serialize({ tenant: { ...tenant, _id: String(tenant._id), metrics: { customers, totalBilled: billed, totalCollected: collected, due, payments: paymentsCount } } }));
  } catch (error) { return fail(error); }
}
