import bcrypt from "bcryptjs";
import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { RoleModel } from "@/lib/models/Role";
import { UserModel } from "@/lib/models/User";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { id } = await params;
    const body = await request.json();
    const password = String(body.password || "");
    if (password.length < 6) return fail(new Error("Password must be at least 6 characters"), 400);
    const tenant = await TenantModel.findById(id).lean();
    if (!tenant) return fail(new Error("Tenant not found"), 404);
    const superRole = await RoleModel.findOne({ tenantId: tenant._id, slug: "super_admin" }).lean();
    if (!superRole) return fail(new Error("Tenant super admin role not found"), 404);
    const owner = await UserModel.findOne({ tenantId: tenant._id, roleIds: superRole._id, isTenantOwner: true }).select("+passwordHash")
      || await UserModel.findOne({ tenantId: tenant._id, roleIds: superRole._id }).select("+passwordHash");
    if (!owner) return fail(new Error("Tenant super admin not found"), 404);
    owner.passwordHash = await bcrypt.hash(password, 10);
    await owner.save();
    return ok({ success: true, ownerEmail: owner.email });
  } catch (error) { return fail(error); }
}
