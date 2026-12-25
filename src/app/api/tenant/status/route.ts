import { getAuthUser, getTenantById, isSubscriptionUsable } from "@/lib/auth/guard";
import { ok, fail } from "@/lib/utils/api";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) return ok({ tenant: null });
    const tenant = await getTenantById(user.tenantId);
    if (!tenant) return ok({ tenant: null });
    const sub = isSubscriptionUsable(tenant);
    return ok({ tenant, usable: sub.ok, reason: sub.reason });
  } catch (error) {
    return fail(error);
  }
}
