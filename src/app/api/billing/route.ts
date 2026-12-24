import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { BillModel } from "@/lib/models/Bill";
import { refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("billing.view");
    await connectDB();
    await refreshBillStatuses();
    const { searchParams } = new URL(request.url);
    const period = searchParams.get("period") || "";
    const status = searchParams.get("status") || "";
    const q = (searchParams.get("q") || "").trim();
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 15)));

    const filter: Record<string, unknown> = { status: { $ne: "void" } };
    if (period) filter.period = period;
    if (status && status !== "all") filter.status = status;
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { wifiIdSnapshot: { $regex: escaped, $options: "i" } },
        { customerNameSnapshot: { $regex: escaped, $options: "i" } },
      ];
    }

    const [bills, total, summary] = await Promise.all([
      BillModel.find(filter).sort({ period: -1, dueDate: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      BillModel.countDocuments(filter),
      BillModel.aggregate<{ _id: string; totalAmount: number; paidAmount: number; balance: number; count: number }>([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$totalAmount" },
            paidAmount: { $sum: "$paidAmount" },
            balance: { $sum: "$balance" },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    return ok(
      serialize({
        items: bills.map((b) => ({ ...b, _id: String(b._id) })),
        total,
        page,
        pages: Math.ceil(total / limit),
        summary: summary[0] || { totalAmount: 0, paidAmount: 0, balance: 0, count: 0 },
      })
    );
  } catch (error) {
    return fail(error);
  }
}
