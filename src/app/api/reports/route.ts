import { requireAuth, tenantFilter } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PaymentModel } from "@/lib/models/Payment";
import { UserModel } from "@/lib/models/User";
import { getCustomerBalances, refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    const user = await requireAuth("reports.view");
    await connectDB();
    await refreshBillStatuses(user.tenantId);
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const areaId = searchParams.get("areaId") || "";
    const method = searchParams.get("method") || "";
    const tf = tenantFilter(user);

    const payFilter: Record<string, unknown> = { ...tf, status: "posted" };
    if (method && method !== "all") payFilter.method = method;
    if (from || to) {
      payFilter.paidAt = {};
      if (from) (payFilter.paidAt as Record<string, unknown>).$gte = new Date(from);
      if (to) { const end = new Date(to); end.setHours(23, 59, 59, 999); (payFilter.paidAt as Record<string, unknown>).$lte = end; }
    }

    const [payments, bills, customers, areas, collectors] = await Promise.all([
      PaymentModel.find(payFilter).lean(),
      BillModel.find({ ...tf, status: { $ne: "void" } }).lean(),
      CustomerModel.find({ ...tf, archivedAt: null }).lean(),
      AreaModel.find(tf).lean(),
      UserModel.find(tf, { name: 1 }).lean(),
    ]);

    const customerMap = new Map(customers.map((c) => [String(c._id), c]));
    const relevantPayments = areaId && areaId !== "all" ? payments.filter((p) => String(customerMap.get(String(p.customerId))?.areaId || "") === areaId) : payments;
    const totalCollected = relevantPayments.reduce((s, p) => s + p.amount, 0);
    const totalBilled = bills.filter((b) => !from || new Date(b.issueDate) >= new Date(from)).reduce((s, b) => s + b.totalAmount, 0);
    const balances = await getCustomerBalances(user.tenantId);
    const totalDue = Array.from(balances.values()).reduce((s, b) => s + b.due, 0);

    const methodBreakdown = Object.entries(relevantPayments.reduce<Record<string, { method: string; amount: number; count: number }>>((acc, p) => { const m = p.method || "other"; if (!acc[m]) acc[m] = { method: m, amount: 0, count: 0 }; acc[m].amount += p.amount; acc[m].count += 1; return acc; }, {})).map(([, v]) => v).sort((a, b) => b.amount - a.amount);

    const areaBreakdown = areas.map((a) => {
      const areaCustomers = customers.filter((c) => String(c.areaId) === String(a._id));
      const ids = new Set(areaCustomers.map((c) => String(c._id)));
      return { areaId: String(a._id), areaName: a.name, areaNameBn: (a as { nameBn?: string }).nameBn || a.name, customers: areaCustomers.length, collected: relevantPayments.filter((p) => ids.has(String(p.customerId))).reduce((s, p) => s + p.amount, 0), due: areaCustomers.reduce((s, c) => s + (balances.get(String(c._id))?.due || 0), 0) };
    });

    const collectorBreakdown = collectors.map((u) => {
      const assigned = customers.filter((c) => String(c.assignedCollectorId || "") === String(u._id));
      const ids = new Set(assigned.map((c) => String(c._id)));
      const collected = relevantPayments.filter((p) => ids.has(String(p.customerId)) || String(p.receivedBy || "") === String(u._id)).reduce((s, p) => s + p.amount, 0);
      return { collectorId: String(u._id), name: u.name, customers: assigned.length, collected, payments: relevantPayments.filter((p) => String(p.receivedBy || "") === String(u._id)).length };
    }).filter((c) => c.collected > 0 || c.customers > 0);

    const ledger = [...relevantPayments.map((p) => ({ type: "payment" as const, date: p.paidAt, customerName: p.customerNameSnapshot, wifiId: p.wifiIdSnapshot, reference: p.receiptNo, method: p.method, debit: 0, credit: p.amount })), ...bills.filter((b) => (!from || new Date(b.issueDate) >= new Date(from)) && (!to || new Date(b.issueDate) <= new Date(`${to}T23:59:59`))).map((b) => ({ type: "bill" as const, date: b.issueDate, customerName: b.customerNameSnapshot, wifiId: b.wifiIdSnapshot, reference: b.period, method: "bill", debit: b.totalAmount, credit: 0 }))].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 60);

    return ok(serialize({ summary: { totalCollected, totalBilled, totalDue, paymentCount: relevantPayments.length, billCount: bills.length, activeCustomers: customers.filter((c) => c.status === "active").length, suspendedCustomers: customers.filter((c) => c.status === "suspended").length, collectionRate: totalBilled > 0 ? Math.min(100, Math.round((totalCollected / totalBilled) * 1000) / 10) : 0 }, methodBreakdown, areaBreakdown, collectorBreakdown, ledger, collectorMap: Object.fromEntries(collectors.map((c) => [String(c._id), c.name])) }));
  } catch (error) { return fail(error); }
}
