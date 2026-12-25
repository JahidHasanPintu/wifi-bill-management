import { Types } from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PaymentModel } from "@/lib/models/Payment";
import { AllocationModel } from "@/lib/models/PaymentAllocation";
import { SettingModel } from "@/lib/models/Setting";
import { AuditLogModel } from "@/lib/models/AuditLog";

export interface CustomerBalance {
  due: number;
  overdue: number;
  lastPaymentAt: string | null;
  unpaidBills: number;
  oldestDueDate: string | null;
}

function tid(tenantId: string) {
  return new Types.ObjectId(tenantId);
}

export async function getCustomerBalances(tenantId: string): Promise<Map<string, CustomerBalance>> {
  const map = new Map<string, CustomerBalance>();
  const t = tid(tenantId);
  const [billAgg, paymentAgg] = await Promise.all([
    BillModel.aggregate<{
      _id: Types.ObjectId;
      due: number;
      overdue: number;
      unpaidBills: number;
      oldestDueDate: Date | null;
    }>([
      { $match: { tenantId: t, status: { $in: ["unpaid", "partial", "overdue"] } } },
      {
        $group: {
          _id: "$customerId",
          due: { $sum: "$balance" },
          overdue: {
            $sum: {
              $cond: [{ $and: [{ $eq: ["$status", "overdue"] }, { $gt: ["$balance", 0] }] }, "$balance", 0],
            },
          },
          unpaidBills: { $sum: 1 },
          oldestDueDate: { $min: "$dueDate" },
        },
      },
    ]),
    PaymentModel.aggregate<{ _id: Types.ObjectId; lastPaymentAt: Date }>([
      { $match: { tenantId: t, status: "posted" } },
      { $group: { _id: "$customerId", lastPaymentAt: { $max: "$paidAt" } } },
    ]),
  ]);

  for (const row of billAgg) {
    map.set(String(row._id), {
      due: row.due || 0,
      overdue: row.overdue || 0,
      lastPaymentAt: null,
      unpaidBills: row.unpaidBills || 0,
      oldestDueDate: row.oldestDueDate ? row.oldestDueDate.toISOString() : null,
    });
  }
  for (const row of paymentAgg) {
    const key = String(row._id);
    const existing = map.get(key);
    if (existing) existing.lastPaymentAt = row.lastPaymentAt.toISOString();
    else
      map.set(key, {
        due: 0,
        overdue: 0,
        lastPaymentAt: row.lastPaymentAt.toISOString(),
        unpaidBills: 0,
        oldestDueDate: null,
      });
  }
  return map;
}

export async function refreshBillStatuses(tenantId: string): Promise<void> {
  const now = new Date();
  await BillModel.updateMany(
    { tenantId: tid(tenantId), status: "unpaid", dueDate: { $lt: now }, balance: { $gt: 0 } },
    { $set: { status: "overdue" } }
  );
}

export async function getSuggestedWifiId(tenantId: string): Promise<string> {
  const customers = await CustomerModel.find({ tenantId: tid(tenantId) }, { wifiId: 1 }).lean();
  let max = 1000;
  for (const c of customers) {
    const n = parseInt(String(c.wifiId).replace(/\D/g, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return `NB-${max + 1}`;
}

export async function generateMonthlyBills(
  tenantId: string,
  period: string,
  dueDay: number,
  actorId: string
): Promise<{ created: number; skipped: number; totalAmount: number }> {
  await connectDB();
  await refreshBillStatuses(tenantId);
  const t = tid(tenantId);

  const [year, month] = period.split("-").map(Number);
  const customers = await CustomerModel.find({ tenantId: t, status: "active", archivedAt: null }).lean();
  const existing = await BillModel.find({ tenantId: t, period }, { billKey: 1 }).lean();
  const existingKeys = new Set(existing.map((b) => b.billKey));

  const issueDate = new Date(year, month - 1, 1);
  const dueDate = new Date(year, month - 1, Math.min(dueDay, 28));
  const docs = [];

  for (const c of customers) {
    const billKey = `${String(c._id)}_${period}`;
    if (existingKeys.has(billKey)) continue;
    const total = Number(c.monthlyCharge || 0);
    docs.push({
      tenantId: t,
      billKey,
      customerId: c._id,
      wifiIdSnapshot: c.wifiId,
      customerNameSnapshot: c.name,
      period,
      issueDate,
      dueDate,
      baseAmount: total,
      discountAmount: 0,
      lateFee: 0,
      adjustmentAmount: 0,
      totalAmount: total,
      paidAmount: 0,
      balance: total,
      status: dueDate < new Date() ? "overdue" : "unpaid",
      createdBy: new Types.ObjectId(actorId),
    });
  }

  let created = 0;
  if (docs.length) {
    try {
      const inserted = await BillModel.insertMany(docs, { ordered: false });
      created = inserted.length;
    } catch (err: unknown) {
      const writeErrors = (err as { writeErrors?: unknown[]; insertedDocs?: unknown[] })?.writeErrors || [];
      const insertedDocs = (err as { insertedDocs?: unknown[] })?.insertedDocs || [];
      created = insertedDocs.length || docs.length - writeErrors.length;
    }
  }

  await AuditLogModel.create({
    tenantId: t,
    actorUserId: new Types.ObjectId(actorId),
    action: "billing.generate",
    entityType: "Bill",
    entityId: period,
    meta: { period, created, skipped: customers.length - created },
  });

  return {
    created,
    skipped: customers.length - created,
    totalAmount: docs.reduce((sum, d) => sum + d.totalAmount, 0),
  };
}

export interface RecordPaymentInput {
  customerId: string;
  amount: number;
  method: "cash" | "bkash" | "nagad" | "rocket" | "bank" | "other";
  reference?: string;
  paidAt?: string;
  note?: string;
  billId?: string | null;
}

export async function recordPayment(tenantId: string, input: RecordPaymentInput, actorId: string) {
  await connectDB();
  const t = tid(tenantId);
  const customer = await CustomerModel.findOne({ _id: input.customerId, tenantId: t });
  if (!customer) throw new Error("Customer not found");

  const setting = await SettingModel.findOne({ tenantId: t, key: "general" }).lean();
  const prefix = (setting?.value as { receiptPrefix?: string } | undefined)?.receiptPrefix || "RCP";
  const now = new Date();
  const ym = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const receiptPrefix = `${prefix}-${ym}-`;
  const monthCount = await PaymentModel.countDocuments({ tenantId: t, receiptNo: { $regex: `^${receiptPrefix}` } });

  let receiptNo = "";
  for (let i = 0; i < 10; i++) {
    const candidate = `${receiptPrefix}${String(monthCount + 1 + i).padStart(4, "0")}`;
    const exists = await PaymentModel.exists({ tenantId: t, receiptNo: candidate });
    if (!exists) {
      receiptNo = candidate;
      break;
    }
  }
  if (!receiptNo) receiptNo = `${receiptPrefix}${Date.now().toString().slice(-6)}`;

  const bills = await BillModel.find({
    tenantId: t,
    customerId: customer._id,
    status: { $in: ["unpaid", "partial", "overdue"] },
    balance: { $gt: 0 },
  }).sort({ dueDate: 1, issueDate: 1 });

  const ordered = input.billId
    ? [...bills].sort((a, b) => (String(a._id) === input.billId ? -1 : String(b._id) === input.billId ? 1 : 0))
    : bills;

  let remaining = input.amount;
  const allocations: { paymentId?: Types.ObjectId; billId: Types.ObjectId; amount: number; tenantId: Types.ObjectId }[] = [];

  for (const bill of ordered) {
    if (remaining <= 0) break;
    const applied = Math.min(remaining, bill.balance);
    bill.paidAmount = Number(bill.paidAmount || 0) + applied;
    bill.balance = Number((bill.balance - applied).toFixed(2));
    bill.status = bill.balance <= 0 ? "paid" : bill.dueDate < now ? "overdue" : "partial";
    await bill.save();
    allocations.push({ billId: bill._id, amount: applied, tenantId: t });
    remaining -= applied;
  }

  const payment = await PaymentModel.create({
    tenantId: t,
    receiptNo,
    customerId: customer._id,
    wifiIdSnapshot: customer.wifiId,
    customerNameSnapshot: customer.name,
    amount: input.amount,
    method: input.method,
    reference: input.reference || "",
    paidAt: input.paidAt ? new Date(input.paidAt) : now,
    receivedBy: new Types.ObjectId(actorId),
    note: input.note || "",
    status: "posted",
  });


  if (allocations.length) {
    await AllocationModel.insertMany(allocations.map((a) => ({ ...a, paymentId: payment._id })));
  }

  await AuditLogModel.create({
    tenantId: t,
    actorUserId: new Types.ObjectId(actorId),
    action: "payments.create",
    entityType: "Payment",
    entityId: String(payment._id),
    meta: { customerId: input.customerId, amount: input.amount, receiptNo },
  });

  return payment;
}
