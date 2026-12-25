import { requireAuth, tenantFilter } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    const user = await requireAuth("due.view");
    await connectDB();
    await refreshBillStatuses(user.tenantId);
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const areaId = searchParams.get("areaId") || "";
    const aging = searchParams.get("aging") || "";
    const tf = tenantFilter(user);

    const [bills, customers, areas, packages] = await Promise.all([
      BillModel.find({ ...tf, status: { $in: ["unpaid", "partial", "overdue"] }, balance: { $gt: 0 } }).lean(),
      CustomerModel.find({ ...tf, archivedAt: null }).lean(),
      AreaModel.find(tf).lean(),
      PackageModel.find(tf).lean(),
    ]);

    const areaMap = new Map(areas.map((a) => [String(a._id), a]));
    const packageMap = new Map(packages.map((p) => [String(p._id), p]));
    const byCustomer = new Map<string, { due: number; overdue: number; oldestDueDate: Date | null }>();
    for (const b of bills) {
      const key = String(b.customerId);
      const row = byCustomer.get(key) || { due: 0, overdue: 0, oldestDueDate: null };
      row.due += b.balance;
      if (b.status === "overdue") row.overdue += b.balance;
      if (!row.oldestDueDate || new Date(b.dueDate) < row.oldestDueDate) row.oldestDueDate = new Date(b.dueDate);
      byCustomer.set(key, row);
    }

    const now = Date.now();
    let items = customers.filter((c) => byCustomer.has(String(c._id))).map((c) => {
      const b = byCustomer.get(String(c._id))!;
      const area = areaMap.get(String(c.areaId));
      const daysOverdue = b.oldestDueDate && b.oldestDueDate.getTime() < now ? Math.floor((now - b.oldestDueDate.getTime()) / 86400000) : 0;
      const bucket = daysOverdue <= 0 ? "notDue" : daysOverdue <= 7 ? "1to7" : daysOverdue <= 30 ? "8to30" : daysOverdue <= 60 ? "31to60" : "60plus";
      return { _id: String(c._id), name: c.name, wifiId: c.wifiId, phoneIntl: c.phoneIntl, address: c.address, areaId: String(c.areaId), areaName: area?.name || "—", areaNameBn: (area as { nameBn?: string } | undefined)?.nameBn || "", packageLabel: c.packageId ? packageMap.get(String(c.packageId))?.speedLabel || "—" : "—", due: b.due, overdue: b.overdue, daysOverdue, agingBucket: bucket, dueDate: b.oldestDueDate?.toISOString() || null, lastPaymentAt: null, followUpStatus: c.followUpStatus, status: c.status };
    });

    if (q) items = items.filter((i) => i.name.toLowerCase().includes(q) || i.wifiId.toLowerCase().includes(q) || i.phoneIntl.includes(q));
    if (areaId) items = items.filter((i) => i.areaId === areaId);
    if (aging) items = items.filter((i) => i.agingBucket === aging);
    items.sort((a, b) => b.daysOverdue - a.daysOverdue || b.due - a.due);

    const summary = { totalDue: items.reduce((s, i) => s + i.due, 0), overdueCount: items.filter((i) => i.daysOverdue > 0).length, dueCount: items.length, buckets: { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 } as Record<string, number>, bucketAmounts: { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 } as Record<string, number> };
    for (const i of items) { summary.buckets[i.agingBucket] = (summary.buckets[i.agingBucket] || 0) + 1; summary.bucketAmounts[i.agingBucket] = (summary.bucketAmounts[i.agingBucket] || 0) + i.due; }
    return ok(serialize({ items, summary }));
  } catch (error) { return fail(error); }
}
