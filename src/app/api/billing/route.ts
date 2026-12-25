import { requireAuth, tenantFilter } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    const user = await requireAuth("billing.view");
    await connectDB();
    await refreshBillStatuses(user.tenantId);
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "";
    const status = searchParams.get("status") || "";
    const areaId = searchParams.get("areaId") || "";
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 15)));
    const tf = tenantFilter(user);

    const filter: Record<string, unknown> = { ...tf };
    if (period) filter.period = period;
    if (status && status !== "all") filter.status = status;
    if (q) {
      const escaped = q.trim().replace(/[.*+?^${}()|]/g, '\$&');
      filter.$or = [{ wifiIdSnapshot: { $regex: escaped, $options: "i" } }, { customerNameSnapshot: { $regex: escaped, $options: "i" } }];
    }
    if (areaId) {
      const customerIds = (await CustomerModel.find({ ...tf, areaId }).select("_id").lean()).map((c) => c._id);
      filter.customerId = { $in: customerIds };
    }

    const [bills, total, summary, customers, areas] = await Promise.all([
      BillModel.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      BillModel.countDocuments(filter),
      BillModel.aggregate([{ $match: filter }, { $group: { _id: "$status", amount: { $sum: "$totalAmount" }, balance: { $sum: "$balance" }, count: { $sum: 1 } } }]),
      CustomerModel.find(tf, { areaId: 1 }).lean(),
      AreaModel.find(tf).lean(),
    ]);
    const customerArea = new Map(customers.map((c) => [String(c._id), String(c.areaId)]));
    const areaMap = new Map(areas.map((a) => [String(a._id), a]));
    const summaryObj = { billed: 0, collected: 0, outstanding: 0, count: 0 };
    for (const s of summary) { summaryObj.billed += s.amount || 0; summaryObj.outstanding += s.balance || 0; summaryObj.count += s.count || 0; }
    summaryObj.collected = summaryObj.billed - summaryObj.outstanding;

    return ok(serialize({ items: bills.map((b) => { const aid = customerArea.get(String(b.customerId)); const area = aid ? areaMap.get(aid) : null; return { ...b, _id: String(b._id), areaName: area?.name || "—", areaNameBn: (area as { nameBn?: string } | undefined)?.nameBn || "" }; }), total, page, pages: Math.ceil(total / limit), summary: summaryObj }));
  } catch (error) { return fail(error); }
}
