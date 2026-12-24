import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { PaymentModel } from "@/lib/models/Payment";
import { fail } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireAuth("reports.export");
    await connectDB();
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const filter: Record<string, unknown> = { status: "posted" };
    if (from || to) {
      filter.paidAt = {};
      if (from) (filter.paidAt as Record<string, unknown>).$gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        (filter.paidAt as Record<string, unknown>).$lte = end;
      }
    }
    const payments = await PaymentModel.find(filter).sort({ paidAt: -1 }).lean();
    const rows = [
      ["Receipt", "Date", "Customer", "WiFi ID", "Amount (BDT)", "Method", "Reference", "Note"],
      ...payments.map((p) => [
        p.receiptNo,
        new Date(p.paidAt).toISOString(),
        p.customerNameSnapshot,
        p.wifiIdSnapshot,
        String(p.amount),
        p.method,
        p.reference || "",
        p.note || "",
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="netbill-collections-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  } catch (error) {
    return fail(error);
  }
}
