import { requireAuth } from "@/lib/auth/guard";
import { generateBillsSchema } from "@/lib/validation/schemas";
import { generateMonthlyBills } from "@/lib/services/ledger";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    const user = await requireAuth("billing.generate");
    const body = generateBillsSchema.parse(await request.json());
    const result = await generateMonthlyBills(body.period, body.dueDay ?? 10, user.id);
    return ok(result, 201);
  } catch (error) {
    return fail(error);
  }
}
