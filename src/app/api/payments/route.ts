import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { PaymentModel } from "@/lib/models/Payment";
import { paymentSchema } from "@/lib/validation/schemas";
import { recordPayment } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("payments.view");
    await connectDB();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const method = searchParams.get("method") || "";
    const from = searchParams.get("from") || "";
    const to = searchParams.get("to") || "";
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 15)));

    const filter: Record<string, unknown> = { status: "posted" };
    if (method && method !== "all") filter.method = method;
    if (from || to) {
      filter.paidAt = {};
      if (from) (filter.paidAt as Record<string, unknown>).$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        (filter.paidAt as Record<string, unknown>).$lte = end;
      }
    }
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { receiptNo: { $regex: escaped, $options: "i" } },
        { customerNameSnapshot: { $regex: escaped, $options: "i" } },
        { wifiIdSnapshot: { $regex: escaped, $options: "i" } },
        { reference: { $regex: escaped, $options: "i" } },
      ];
    }

    const [payments, total, summary] = await Promise.all([
      PaymentModel.find(filter).sort({ paidAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      PaymentModel.countDocuments(filter),
      PaymentModel.aggregate<{ _id: string; total: number; count: number }>([
        { $match: filter },
        { $group: { _id: null, total: { $sum: "$amount" }, count: { $sum: 1 } } },
      ]),
    ]);

    return ok(
      serialize({
        items: payments.map((p) => ({ ...p, _id: String(p._id) })),
        total,
        page,
        pages: Math.ceil(total / limit),
        summary: summary[0] || { total: 0, count: 0 },
      })
    );
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth("payments.create");
    const body = paymentSchema.parse(await request.json());
    const payment = await recordPayment(
      {
        customerId: body.customerId,
        amount: body.amount,
        method: body.method,
        reference: body.reference,
        paidAt: body.paidAt,
        note: body.note,
        billId: body.billId,
      },
      user.id
    );
    return ok(serialize(payment), 201);
  } catch (error) {
    return fail(error);
  }
}
