import { requireAuth } from "@/lib/auth/guard";
import { generateMonthlyBills } from "@/lib/services/ledger";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    const user = await requireAuth("billing.generate");
    const body = await request.json();
    const period = String(body.period || "").trim();
    const dueDay = Math.min(28, Math.max(1, Number(body.dueDay || 10)));
    if (!/^\d{4}-\d{2}$/.test(period)) return fail(new Error("Invalid period (YYYY-MM)"), 400);
    const result = await generateMonthlyBills(user.tenantId, period, dueDay, user.id);
    return ok(result);
  } catch (error) { return fail(error); }
}
