import { cookies } from "next/headers";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { RoleModel } from "@/lib/models/Role";
import { UserModel } from "@/lib/models/User";
import { TenantModel } from "@/lib/models/Tenant";
import { collectPermissions, type Permission } from "@/lib/permissions";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  roles: { id: string; name: string; nameBn: string; slug: string }[];
  permissions: Permission[];
  assignedAreaIds: string[];
  isSuperAdmin: boolean;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

export interface TenantContext {
  id: string;
  name: string;
  slug: string;
  status: "active" | "suspended";
  subscriptionStatus: "trial" | "active" | "expired" | "suspended";
  plan: "monthly" | "yearly" | "trial";
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
}

export class AuthError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 401, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function tenantObjId(user: { tenantId: string }) {
  return new Types.ObjectId(user.tenantId);
}

export function tenantFilter(user: { tenantId: string }) {
  return { tenantId: new Types.ObjectId(user.tenantId) };
}

export function isSubscriptionUsable(tenant: { status: string; subscriptionStatus: string; subscriptionEndsAt?: Date | string | null; trialEndsAt?: Date | string | null }) {
  if (tenant.status === "suspended") return { ok: false as const, reason: "suspended" as const };
  if (tenant.subscriptionStatus === "suspended") return { ok: false as const, reason: "suspended" as const };
  if (tenant.subscriptionStatus === "expired") return { ok: false as const, reason: "expired" as const };
  const end = tenant.subscriptionStatus === "trial" ? tenant.trialEndsAt : tenant.subscriptionEndsAt;
  if (end && new Date(end).getTime() < Date.now()) return { ok: false as const, reason: "expired" as const };
  return { ok: true as const, reason: null };
}


export async function getTenantSubscriptionState(tenantId: string) {
  const tenant = await TenantModel.findById(tenantId).lean();
  if (!tenant) return { usable: false, reason: "missing" as const, tenant: null };
  const usable = isSubscriptionUsable(tenant);
  return {
    usable: usable.ok,
    reason: usable.reason,
    tenant: {
      id: String(tenant._id),
      name: tenant.name,
      slug: tenant.slug,
      status: tenant.status,
      subscriptionStatus: tenant.subscriptionStatus,
      plan: tenant.plan,
      trialEndsAt: tenant.trialEndsAt,
      subscriptionEndsAt: tenant.subscriptionEndsAt,
      ownerName: tenant.ownerName,
      ownerEmail: tenant.ownerEmail,
      ownerPhone: tenant.ownerPhone,
    },
  };
}
export async function getTenantById(id: string): Promise<TenantContext | null> {
  await connectDB();
  const t = await TenantModel.findById(id).lean();
  if (!t) return null;
  return {
    id: String(t._id),
    name: t.name,
    slug: t.slug,
    status: t.status as TenantContext["status"],
    subscriptionStatus: t.subscriptionStatus as TenantContext["subscriptionStatus"],
    plan: t.plan as TenantContext["plan"],
    trialEndsAt: t.trialEndsAt ? new Date(t.trialEndsAt).toISOString() : null,
    subscriptionEndsAt: t.subscriptionEndsAt ? new Date(t.subscriptionEndsAt).toISOString() : null,
    ownerName: t.ownerName,
    ownerEmail: t.ownerEmail,
    ownerPhone: t.ownerPhone,
  };
}

export async function getAuthUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session || !session.tenantId) return null;

  await connectDB();
  const [user, tenant] = await Promise.all([
    UserModel.findOne({ _id: session.sub, tenantId: session.tenantId }).lean(),
    TenantModel.findById(session.tenantId).lean(),
  ]);
  if (!user || !user.isActive || !tenant) return null;

  const roles = await RoleModel.find({ _id: { $in: user.roleIds || [] }, tenantId: tenant._id }).lean();
  const permissions = collectPermissions(roles);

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
    permissions: Array.from(permissions),
    assignedAreaIds: (user.assignedAreaIds || []).map(String),
    isSuperAdmin: roles.some((r) => r.slug === "super_admin"),
    tenantId: String(tenant._id),
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
  };
}

export async function requireAuth(permission?: Permission, options?: { allowBlocked?: boolean }): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) throw new AuthError("Authentication required", 401);
  if (permission && !user.permissions.includes(permission)) {
    throw new AuthError("You do not have permission for this action", 403);
  }
  if (!options?.allowBlocked) {
    const tenant = await TenantModel.findById(user.tenantId).lean();
    if (!tenant) throw new AuthError("Tenant not found", 401);
    const sub = isSubscriptionUsable(tenant);
    if (!sub.ok) throw new AuthError(sub.reason === "suspended" ? "Account suspended" : "Subscription expired", 402, sub.reason);
  }
  return user;
}

export async function requireActiveTenant() {
  const user = await getAuthUser();
  if (!user) throw new AuthError("Authentication required", 401);
  const tenant = await TenantModel.findById(user.tenantId).lean();
  if (!tenant) throw new AuthError("Tenant not found", 401);
  return { user, tenant: (await getTenantById(user.tenantId))! };
}
