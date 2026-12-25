import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/User";
import { TenantModel } from "@/lib/models/Tenant";
import { loginSchema } from "@/lib/validation/schemas";
import { signSession, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth/session";
import { authUserFromDb } from "@/lib/auth/helpers";
import { ok, fail } from "@/lib/utils/api";
import { isSubscriptionUsable } from "@/lib/auth/guard";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    await connectDB();
    const user = await UserModel.findOne({ email: body.email.toLowerCase() }).select("+passwordHash");
    if (!user || !user.isActive || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return fail(new Error("Invalid email or password"), 401);
    }

    const tenant = await TenantModel.findById(user.tenantId).lean();
    if (!tenant) return fail(new Error("Account not found"), 401);
    const sub = isSubscriptionUsable(tenant);

    user.lastLoginAt = new Date();
    await user.save();

    const token = await signSession({
      sub: String(user._id),
      name: user.name,
      email: user.email,
      tenantId: String(tenant._id),
      tenantSlug: tenant.slug,
      tenantDb: "shared",
    });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions);

    return ok({ user: await authUserFromDb(user), tenant: { id: String(tenant._id), name: tenant.name, slug: tenant.slug, status: tenant.status, subscriptionStatus: tenant.subscriptionStatus, subscriptionEndsAt: tenant.subscriptionEndsAt, trialEndsAt: tenant.trialEndsAt }, subscriptionUsable: sub.ok, subscriptionReason: sub.reason });
  } catch (error) {
    return fail(error);
  }
}
