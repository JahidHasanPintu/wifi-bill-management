import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { getCustomerBalances, refreshBillStatuses } from "@/lib/services/ledger";
import { ageOfOverdue } from "@/lib/utils/format";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("due.view");
    await connectDB();
    await refreshBillStatuses();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const areaId = searchParams.get("areaId") || "";
    const aging = searchParams.get("aging") || "";

    const [customers, balances, areas] = await Promise.all([
      CustomerModel.find({ archivedAt: null }).lean(),
      getCustomerBalances(),
      AreaModel.find().lean(),
    ]);

    const areaMap = new Map(areas.map((a) => [String(a._id), a]));
    const oldestBillByCustomer = new Map<string, Date>();
    const overdueBills = await BillModel.find({ status: "overdue", balance: { $gt: 0 } }, { customerId: 1, dueDate: 1 }).sort({ dueDate: 1 }).lean();
    for (const b of overdueBills) {
      const key = String(b.customerId);
      if (!oldestBillByCustomer.has(key)) oldestBillByCustomer.set(key, b.dueDate);
    }

    const bucketOf = (days: number): string => {
      if (days <= 0) return "notDue";
      if (days <= 7) return "1to7";
      if (days <= 30) return "8to30";
      if (days <= 60) return "31to60";
      return "60plus";
    };

    let items = customers
      .map((c) => {
        const bal = balances.get(String(c._id));
        const due = bal?.due || 0;
        const dueDate = oldestBillByCustomer.get(String(c._id)) || (bal?.oldestDueDate ? new Date(bal.oldestDueDate) : null);
        const daysOverdue = dueDate && bal && bal.overdue > 0 ? ageOfOverdue(dueDate) : 0;
        const area = areaMap.get(String(c.areaId));
        return {
          _id: String(c._id),
          name: c.name,
          wifiId: c.wifiId,
          phone: c.phone,
          phoneIntl: c.phoneIntl,
          address: c.address,
          areaName: area?.name || "—",
          areaNameBn: (area as { nameBn?: string } | undefined)?.nameBn || "",
          monthlyCharge: c.monthlyCharge,
          due,
          overdue: bal?.overdue || 0,
          daysOverdue,
          agingBucket: bucketOf(daysOverdue),
          dueDate: dueDate ? dueDate.toISOString() : null,
          lastPaymentAt: bal?.lastPaymentAt || null,
          followUpStatus: c.followUpStatus,
          nextFollowUpAt: c.nextFollowUpAt,
          status: c.status,
        };
      })
      .filter((c) => c.due > 0);

    const buckets = { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 };
    const bucketAmounts = { notDue: 0, "1to7": 0, "8to30": 0, "31to60": 0, "60plus": 0 };
    for (const c of items) {
      buckets[c.agingBucket as keyof typeof buckets] += 1;
      bucketAmounts[c.agingBucket as keyof typeof bucketAmounts] += c.due;
    }

    if (q) {
      const lower = q.toLowerCase();
      items = items.filter((c) =>
        [c.name, c.wifiId, c.phone, c.phoneIntl, c.areaName].some((v) => String(v).toLowerCase().includes(lower))
      );
    }
    if (areaId) items = items.filter((c) => areas.some((a) => String(a._id) === areaId && a.name === c.areaName));
    if (aging && aging !== "all") items = items.filter((c) => c.agingBucket === aging);

    items.sort((a, b) => b.daysOverdue - a.daysOverdue || b.due - a.due);

    return ok(
      serialize({
        items,
        summary: {
          totalDue: items.reduce((s, c) => s + c.due, 0),
          overdueCount: items.filter((c) => c.daysOverdue > 0).length,
          dueCount: items.length,
          buckets,
          bucketAmounts,
        },
      })
    );
  } catch (error) {
    return fail(error);
  }
}
