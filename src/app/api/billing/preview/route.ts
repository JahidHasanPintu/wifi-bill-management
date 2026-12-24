import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { generateBillsSchema } from "@/lib/validation/schemas";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    await requireAuth("billing.generate");
    await connectDB();
    const body = generateBillsSchema.parse(await request.json());
    const activeCustomers = await CustomerModel.find({ status: "active", archivedAt: null }, { monthlyCharge: 1 }).lean();
    const existing = await BillModel.find({ period: body.period }, { billKey: 1 }).lean();
    const existingKeys = new Set(existing.map((b) => b.billKey));
    const toCreate = activeCustomers.filter((c) => !existingKeys.has(`${String(c._id)}_${body.period}`));

    return ok({
      period: body.period,
      willCreate: toCreate.length,
      alreadyExists: activeCustomers.length - toCreate.length,
      totalAmount: toCreate.reduce((s, c) => s + Number(c.monthlyCharge || 0), 0),
    });
  } catch (error) {
    return fail(error);
  }
}
