import { RoleModel } from "@/lib/models/Role";
import { collectPermissions } from "@/lib/permissions";
import type { AuthUser } from "@/lib/auth/guard";
import { TenantModel } from "@/lib/models/Tenant";

export async function authUserFromDb(user: {
  _id: unknown;
  name: string;
  email: string;
  phone?: string;
  roleIds?: unknown[];
  assignedAreaIds?: unknown[];
  tenantId: unknown;
}): Promise<AuthUser> {
  const tenant = await TenantModel.findById(user.tenantId).lean();
  const roles = await RoleModel.find({ _id: { $in: user.roleIds || [] }, tenantId: user.tenantId }).lean();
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
    tenantId: String(user.tenantId),
    tenantSlug: tenant?.slug || "",
    tenantName: tenant?.name || "",
  };
}
