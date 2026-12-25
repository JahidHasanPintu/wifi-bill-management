import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { RoleModel } from "@/lib/models/Role";
import { UserModel } from "@/lib/models/User";
import { AreaModel } from "@/lib/models/Area";
import { PackageModel } from "@/lib/models/Package";
import { CustomerModel } from "@/lib/models/Customer";
import { BillModel } from "@/lib/models/Bill";
import { PaymentModel } from "@/lib/models/Payment";
import { AllocationModel } from "@/lib/models/PaymentAllocation";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    if (String(body.confirm || "") !== "RESET") return fail(new Error("Type RESET to confirm"), 400);
    const tenant = await TenantModel.findById(id).lean();
    if (!tenant) return fail(new Error("Tenant not found"), 404);
    const tf = { tenantId: tenant._id };
    const superRole = await RoleModel.findOne({ ...tf, slug: "super_admin" }).lean();
    const keepUserIds = superRole ? (await UserModel.find({ ...tf, roleIds: superRole._id }, { _id: 1 }).lean()).map((u) => u._id) : [];
    await Promise.all([
      AllocationModel.deleteMany(tf),
      PaymentModel.deleteMany(tf),
      BillModel.deleteMany(tf),
      CustomerModel.deleteMany(tf),
      AuditLogModel.deleteMany(tf),
      UserModel.deleteMany({ ...tf, _id: { $nin: keepUserIds } }),
      // keep roles/settings/areas/packages for tenant usability
    ]);
    // ensure at least basic defaults exist
    const areaCount = await AreaModel.countDocuments(tf);
    if (areaCount === 0) await AreaModel.create({ tenantId: tenant._id, name: "Main Area", nameBn: "প্রধান এলাকা", code: "MAIN" });
    const pkgCount = await PackageModel.countDocuments(tf);
    if (pkgCount === 0) await PackageModel.create({ tenantId: tenant._id, name: "Basic 10 Mbps", speedLabel: "10 Mbps", monthlyPrice: 500 });
    return ok({ success: true });
  } catch (error) { return fail(error); }
}
