import { requireAuth, tenantFilter } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { CustomerModel } from "@/lib/models/Customer";
import { BillModel } from "@/lib/models/Bill";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    const user = await requireAuth("billing.generate");
    await connectDB();
    const body = await request.json();
    const period = String(body.period || "").trim();
    if (!/^\d{4}-\d{2}$/.test(period)) return fail(new Error("Invalid period (YYYY-MM)"), 400);
    const tf = tenantFilter(user);
    const [activeCustomers, existing] = await Promise.all([
      CustomerModel.find({ ...tf, status: "active", archivedAt: null }, { monthlyCharge: 1 }).lean(),
      BillModel.find({ ...tf, period }, { billKey: 1 }).lean(),
    ]);
    const existingKeys = new Set(existing.map((b) => b.billKey));
    const toCreate = activeCustomers.filter((c) => !existingKeys.has(`${String(c._id)}_${period}`));
    const totalAmount = toCreate.reduce((sum, c) => sum + (c.monthlyCharge || 0), 0);
    return ok({ period, activeCustomers: activeCustomers.length, existing: existing.length, willCreate: toCreate.length, willSkip: activeCustomers.length - toCreate.length, totalAmount });
  } catch (error) { return fail(error); }
}
