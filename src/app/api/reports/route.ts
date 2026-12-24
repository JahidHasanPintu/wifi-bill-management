import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PaymentModel } from "@/lib/models/Payment";
import { UserModel } from "@/lib/models/User";
import { fail, ok, serialize } from "@/lib/utils/api";

function dateRange(from?: string, to?: string) {
  const filter: Record<string, unknown> = {};
  if (from) filter.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    filter.$lte = end;
  }
  return Object.keys(filter).length ? filter : undefined;
}

export async function GET(request: Request) {
  try {
    await requireAuth("reports.view");
    await connectDB();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const method = searchParams.get("method") || "";
    const areaId = searchParams.get("areaId") || "";

    const payFilter: Record<string, unknown> = { status: "posted" };
    const paidAt = dateRange(from, to);
    if (paidAt) payFilter.paidAt = paidAt;
    if (method && method !== "all") payFilter.method = method;

    const [payments, bills, customers, areas, collectors] = await Promise.all([
      PaymentModel.find(payFilter).lean(),
      BillModel.find({ status: { $ne: "void" } }).lean(),
      CustomerModel.find({ archivedAt: null }).lean(),
      AreaModel.find().lean(),
      UserModel.find({}, { name: 1 }).lean(),
    ]);

    const collectorMap = new Map(collectors.map((u) => [String(u._id), u.name]));
    const customerMap = new Map(customers.map((c) => [String(c._id), c]));

    const relevantPayments =
      areaId && areaId !== "all"
        ? payments.filter((p) => String(customerMap.get(String(p.customerId))?.areaId || "") === areaId)
        : payments;

    const methodNames = ["cash", "bkash", "nagad", "rocket", "bank", "other"];
    const methodBreakdown = methodNames.map((m) => {
      const rows = relevantPayments.filter((p) => p.method === m);
      return { method: m, amount: rows.reduce((s, p) => s + p.amount, 0), count: rows.length };
    });

    const areaBreakdown = areas.map((a) => {
      const areaCustomers = customers.filter((c) => String(c.areaId) === String(a._id));
      const ids = new Set(areaCustomers.map((c) => String(c._id)));
      const collected = relevantPayments
        .filter((p) => ids.has(String(p.customerId)))
        .reduce((s, p) => s + p.amount, 0);
      const due = bills
        .filter((b) => ids.has(String(b.customerId)) && ["unpaid", "partial", "overdue"].includes(b.status))
        .reduce((s, b) => s + b.balance, 0);
      return {
        areaId: String(a._id),
        areaName: a.name,
        areaNameBn: (a as { nameBn?: string }).nameBn || a.name,
        customers: areaCustomers.length,
        collected,
        due,
      };
    });

    const collectorBreakdown = collectors
      .map((u) => {
        const assigned = customers.filter((c) => String(c.assignedCollectorId || "") === String(u._id));
        const ids = new Set(assigned.map((c) => String(c._id)));
        const collected = relevantPayments
          .filter((p) => ids.has(String(p.customerId)) || String(p.receivedBy || "") === String(u._id))
          .reduce((s, p) => s + p.amount, 0);
        return {
          collectorId: String(u._id),
          name: u.name,
          customers: assigned.length,
          collected,
          payments: relevantPayments.filter((p) => String(p.receivedBy || "") === String(u._id)).length,
        };
      })
      .filter((c) => c.collected > 0 || c.customers > 0)
      .sort((a, b) => b.collected - a.collected);

    const totalCollected = relevantPayments.reduce((s, p) => s + p.amount, 0);
    const totalBilled = bills.reduce((s, b) => s + b.totalAmount, 0);
    const totalDue = bills
      .filter((b) => ["unpaid", "partial", "overdue"].includes(b.status))
      .reduce((s, b) => s + b.balance, 0);

    const ledger = [
      ...bills.map((b) => ({
        type: "bill" as const,
        date: b.issueDate,
        customerName: b.customerNameSnapshot,
        wifiId: b.wifiIdSnapshot,
        reference: b.period,
        debit: b.totalAmount,
        credit: 0,
      })),
      ...relevantPayments.map((p) => ({
        type: "payment" as const,
        date: p.paidAt,
        customerName: p.customerNameSnapshot,
        wifiId: p.wifiIdSnapshot,
        reference: p.receiptNo,
        debit: 0,
        credit: p.amount,
      })),
    ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    return ok(
      serialize({
        summary: {
          totalCollected,
          totalBilled,
          totalDue,
          paymentCount: relevantPayments.length,
          billCount: bills.length,
          activeCustomers: customers.filter((c) => c.status === "active").length,
          suspendedCustomers: customers.filter((c) => c.status === "suspended").length,
          collectionRate: totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 1000) / 10 : 0,
        },
        methodBreakdown,
        areaBreakdown,
        collectorBreakdown,
        ledger: ledger.slice(0, 60),
        collectorMap: Object.fromEntries(collectorMap),
      })
    );
  } catch (error) {
    return fail(error);
  }
}
