import { RoleModel } from "@/lib/models/Role";
import { collectPermissions } from "@/lib/permissions";
import type { AuthUser } from "@/lib/auth/guard";

export async function authUserFromDb(user: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string;
  roleIds?: unknown[];
  assignedAreaIds?: unknown[];
}): Promise<AuthUser> {
  const roles = await RoleModel.find({ _id: { $in: user.roleIds || [] } }).lean();
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    roles: roles.map((r) => ({
      id: String(r._id),
      name: r.name,
      nameBn: (r as { nameBn?: string }).nameBn || r.name,
      slug: r.slug,
    })),
    permissions: Array.from(collectPermissions(roles)),
    assignedAreaIds: (user.assignedAreaIds || []).map(String),
    isSuperAdmin: roles.some((r) => r.slug === "super_admin"),
  };
}
