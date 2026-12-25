import { getAuthUser, getTenantById, isSubscriptionUsable } from "@/lib/auth/guard";
import { ok, fail } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) return ok({ user: null, tenant: null });
    const tenant = await getTenantById(user.tenantId);
    const sub = tenant ? isSubscriptionUsable(tenant) : { ok: false, reason: "expired" as const };
    return ok({ user, tenant, subscriptionUsable: sub.ok, subscriptionReason: sub.reason });
  } catch (error) {
    return fail(error);
  }
}
