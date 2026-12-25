import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { requireAuth, tenantFilter, tenantObjId } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { PackageModel } from "@/lib/models/Package";
import { SettingModel } from "@/lib/models/Setting";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { UserModel } from "@/lib/models/User";
import { RoleModel } from "@/lib/models/Role";
import { CustomerModel } from "@/lib/models/Customer";
import { BillModel } from "@/lib/models/Bill";
import { PaymentModel } from "@/lib/models/Payment";
import { AllocationModel } from "@/lib/models/PaymentAllocation";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await requireAuth("settings.manage");
    await connectDB();
    const tf = tenantFilter(user);
    const [setting, packages, areas] = await Promise.all([
      SettingModel.findOne({ ...tf, key: "general" }).lean(),
      PackageModel.find(tf).sort({ monthlyPrice: 1 }).lean(),
      AreaModel.find(tf).sort({ name: 1 }).lean(),
    ]);
    return ok(serialize({ settings: setting?.value || {}, packages: packages.map((p) => ({ ...p, _id: String(p._id) })), areas: areas.map((a) => ({ ...a, _id: String(a._id) })) }));
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const action = body.action || "general";

    if (action === "changePassword") {
      const actor = await requireAuth();
      await connectDB();
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (!currentPassword || !newPassword) return fail(new Error("Current and new password are required"), 400);
      if (newPassword.length < 6) return fail(new Error("New password must be at least 6 characters"), 400);
      const user = await UserModel.findOne({ _id: actor.id, tenantId: actor.tenantId }).select("+passwordHash");
      if (!user) return fail(new Error("User not found"), 404);
      const match = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!match) return fail(new Error("Current password is incorrect"), 400);
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      await user.save();
      await AuditLogModel.create({ tenantId: tenantObjId(actor), actorUserId: new Types.ObjectId(actor.id), action: "users.change_own_password", entityType: "User", entityId: actor.id });
      return ok({ success: true });
    }

    if (action === "resetAllData") {
      const actor = await requireAuth("settings.manage");
      if (!actor.isSuperAdmin) return fail(new Error("Only super admin can reset all data"), 403);
      await connectDB();
      const tf = tenantFilter(actor);
      const t = tenantObjId(actor);
      const password = String(body.password || "");
      const confirm = String(body.confirm || "");
      if (!password) return fail(new Error("Password is required"), 400);
      if (confirm !== "RESET") return fail(new Error("Type RESET to confirm"), 400);
      const user = await UserModel.findOne({ _id: actor.id, ...tf }).select("+passwordHash");
      if (!user) return fail(new Error("User not found"), 404);
      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) return fail(new Error("Password is incorrect"), 400);

      const superAdminRole = await RoleModel.findOne({ ...tf, slug: "super_admin" }).lean();
      const superAdminIds = superAdminRole ? (await UserModel.find({ ...tf, roleIds: superAdminRole._id }, { _id: 1 }).lean()).map((u) => u._id) : [new Types.ObjectId(actor.id)];

      await Promise.all([
        AllocationModel.deleteMany(tf),
        PaymentModel.deleteMany(tf),
        BillModel.deleteMany(tf),
        CustomerModel.deleteMany(tf),
        AuditLogModel.deleteMany(tf),
        UserModel.deleteMany({ ...tf, _id: { $nin: superAdminIds } }),
      ]);

      await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(actor.id), action: "settings.reset_all_data", entityType: "System", entityId: "all", meta: { keptSuperAdminIds: superAdminIds.map(String) } });
      return ok({ success: true });
    }

    const actor = await requireAuth("settings.manage");
    await connectDB();
    const tf = tenantFilter(actor);
    const t = tenantObjId(actor);

    if (action === "general") {
      const value = { businessName: String(body.businessName || "NetBill ISP"), businessPhone: String(body.businessPhone || ""), businessAddress: String(body.businessAddress || ""), graceDays: Number(body.graceDays || 5), receiptPrefix: String(body.receiptPrefix || "RCP").toUpperCase(), templates: body.templates || { bn: "আসসালামু আলাইকুম {name}, আপনার {amount} টাকার WiFi বিল বাকি আছে।", en: "Assalamu Alaikum {name}, your WiFi bill of {amount} BDT is due." } };
      await SettingModel.findOneAndUpdate({ ...tf, key: "general" }, { $set: { value, tenantId: t } }, { upsert: true, new: true });
      await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(actor.id), action: "settings.update", entityType: "Setting", entityId: "general" });
      return ok({ settings: value });
    }
    if (action === "addPackage") {
      if (!body.name || !body.speedLabel || Number(body.monthlyPrice) < 0) return fail(new Error("Package name, speed and price are required"), 400);
      const pkg = await PackageModel.create({ tenantId: t, name: String(body.name).trim(), speedLabel: String(body.speedLabel).trim(), monthlyPrice: Number(body.monthlyPrice) });
      return ok(serialize(pkg), 201);
    }
    if (action === "deletePackage") { await PackageModel.findOneAndUpdate({ _id: body.id, ...tf }, { isActive: false }); return ok({ success: true }); }
    if (action === "addArea") {
      if (!body.name || !body.code) return fail(new Error("Area name and code are required"), 400);
      const area = await AreaModel.create({ tenantId: t, name: String(body.name).trim(), nameBn: String(body.nameBn || body.name).trim(), code: String(body.code).trim().toUpperCase() });
      return ok(serialize(area), 201);
    }
    if (action === "deleteArea") { await AreaModel.findOneAndUpdate({ _id: body.id, ...tf }, { isActive: false }); return ok({ success: true }); }

    return fail(new Error("Unknown action"), 400);
  } catch (error) { return fail(error); }
}
