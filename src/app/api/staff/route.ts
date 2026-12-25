import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/User";
import { RoleModel } from "@/lib/models/Role";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { ROLE_DEFINITIONS, PERMISSIONS } from "@/lib/permissions";
import { userSchema } from "@/lib/validation/schemas";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET() {
  try {
    await requireAuth("users.view");
    await connectDB();
    const [users, roles] = await Promise.all([
      UserModel.find().select("-passwordHash").sort({ createdAt: -1 }).lean(),
      RoleModel.find().sort({ createdAt: 1 }).lean(),
    ]);
    const roleMap = new Map(roles.map((r) => [String(r._id), r]));
    return ok(
      serialize({
        users: users.map((u) => ({
          _id: String(u._id),
          name: u.name,
          email: u.email,
          phone: u.phone || "",
          isActive: u.isActive,
          lastLoginAt: u.lastLoginAt,
          roleIds: (u.roleIds || []).map(String),
          roleNames: (u.roleIds || []).map((id) => roleMap.get(String(id))?.name || "—"),
          roleNamesBn: (u.roleIds || []).map(
            (id) => (roleMap.get(String(id)) as { nameBn?: string } | undefined)?.nameBn || roleMap.get(String(id))?.name || "—"
          ),
        })),
        roles: roles.map((r) => ({
          _id: String(r._id),
          name: r.name,
          nameBn: (r as { nameBn?: string }).nameBn || r.name,
          slug: r.slug,
          description: r.description,
          permissions: r.permissions,
          isSystemRole: r.isSystemRole,
        })),
        permissions: PERMISSIONS,
        roleDefinitions: ROLE_DEFINITIONS,
      })
    );
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAuth("users.manage");
    await connectDB();
    const body = userSchema.parse(await request.json());
    if (!body.password) return fail(new Error("Password is required for new members"), 400);

    const exists = await UserModel.exists({ email: body.email.toLowerCase() });
    if (exists) return fail(new Error("Email is already in use"), 409);

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await UserModel.create({
      name: body.name,
      email: body.email.toLowerCase(),
      phone: body.phone || "",
      passwordHash,
      roleIds: body.roleIds.map((id) => new Types.ObjectId(id)),
      isActive: body.isActive ?? true,
    });

    await AuditLogModel.create({
      actorUserId: new Types.ObjectId(actor.id),
      action: "users.create",
      entityType: "User",
      entityId: String(user._id),
      meta: { email: user.email, roleIds: body.roleIds },
    });

    return ok({ _id: String(user._id), name: user.name, email: user.email }, 201);
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAuth("users.manage");
    await connectDB();
    const body = await request.json();
    if (!body.id || !Types.ObjectId.isValid(body.id)) return fail(new Error("Invalid user ID"), 400);
    const user = await UserModel.findById(body.id);
    if (!user) return fail(new Error("User not found"), 404);

    const targetRoles = await RoleModel.find({ _id: { $in: user.roleIds || [] } }).lean();
    const targetIsSuperAdmin = targetRoles.some((r) => r.slug === "super_admin");

    if (typeof body.isActive === "boolean") {
      if (targetIsSuperAdmin && body.isActive === false) return fail(new Error("Super admin cannot be deactivated"), 400);
      user.isActive = body.isActive;
    }
    if (Array.isArray(body.roleIds)) {
      if (targetIsSuperAdmin && !actor.isSuperAdmin) return fail(new Error("Only super admin can change super admin roles"), 403);
      user.roleIds = body.roleIds.map((id: string) => new Types.ObjectId(id));
    }
    if (body.password && body.password.length >= 6) {
      if (targetIsSuperAdmin && !actor.isSuperAdmin) return fail(new Error("Only super admin can reset a super admin password"), 403);
      user.passwordHash = await bcrypt.hash(body.password, 10);
    }
    await user.save();

    await AuditLogModel.create({
      actorUserId: new Types.ObjectId(actor.id),
      action: body.password ? "users.reset_password" : "users.update",
      entityType: "User",
      entityId: String(user._id),
      meta: { isActive: user.isActive, roleIds: user.roleIds.map(String), passwordChanged: !!body.password },
    });

    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
