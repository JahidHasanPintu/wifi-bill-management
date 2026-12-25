import { requireAuth, tenantFilter } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { UserModel } from "@/lib/models/User";
import { SettingModel } from "@/lib/models/Setting";
import { getSuggestedWifiId, refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await requireAuth();
    await connectDB();
    await refreshBillStatuses(user.tenantId);
    const tf = tenantFilter(user);
    const [areas, packages, collectors, settings, suggestedWifiId, customerCount, overdueCount] = await Promise.all([
      AreaModel.find({ ...tf, isActive: true }).sort({ name: 1 }).lean(),
      PackageModel.find({ ...tf, isActive: true }).sort({ monthlyPrice: 1 }).lean(),
      UserModel.find({ ...tf, isActive: true }).populate("roleIds", "slug").lean(),
      SettingModel.findOne({ ...tf, key: "general" }).lean(),
      getSuggestedWifiId(user.tenantId),
      CustomerModel.countDocuments({ ...tf, archivedAt: null }),
      BillModel.countDocuments({ ...tf, status: "overdue", balance: { $gt: 0 } }),
    ]);

    const value = (settings?.value || {}) as Record<string, unknown>;
    return ok(serialize({
      areas: areas.map((a) => ({ _id: String(a._id), name: a.name, nameBn: (a as { nameBn?: string }).nameBn || a.name, code: a.code })),
      packages: packages.map((p) => ({ _id: String(p._id), name: p.name, speedLabel: p.speedLabel, monthlyPrice: p.monthlyPrice })),
      collectors: collectors.filter((u) => (u.roleIds || []).some((r) => (r as unknown as { slug?: string }).slug === "collector")).map((u) => ({ _id: String(u._id), name: u.name })),
      settings: { businessName: (value.businessName as string) || "NetBill ISP", businessPhone: (value.businessPhone as string) || "", businessAddress: (value.businessAddress as string) || "", graceDays: Number(value.graceDays || 5), receiptPrefix: (value.receiptPrefix as string) || "RCP", templates: (value.templates as { bn: string; en: string }) || { bn: "আসসালামু আলাইকুম {name}, আপনার {amount} টাকার WiFi বিল বাকি আছে।", en: "Assalamu Alaikum {name}, your WiFi bill of {amount} BDT is due." } },
      suggestedWifiId, customerCount, overdueCount,
    }));
  } catch (error) {
    return fail(error);
  }
}
