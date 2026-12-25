import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { id } = await params;
    const body = await request.json();
    const tenant = await TenantModel.findById(id);
    if (!tenant) return fail(new Error("Tenant not found"), 404);

    const mode = String(body.mode || "monthly");
    const now = new Date();
    const base = tenant.subscriptionEndsAt && new Date(tenant.subscriptionEndsAt) > now ? new Date(tenant.subscriptionEndsAt) : now;
    let next: Date;
    let plan = tenant.plan;
    if (mode === "yearly") { next = new Date(base); next.setFullYear(next.getFullYear() + 1); plan = "yearly"; }
    else if (mode === "custom") {
      if (!body.subscriptionEndsAt) return fail(new Error("subscriptionEndsAt required"), 400);
      next = new Date(body.subscriptionEndsAt);
      if (Number.isNaN(next.getTime())) return fail(new Error("Invalid date"), 400);
    } else { next = new Date(base); next.setMonth(next.getMonth() + 1); plan = "monthly"; }

    tenant.subscriptionEndsAt = next;
    tenant.plan = plan as typeof tenant.plan;
    tenant.subscriptionStatus = "active";
    tenant.status = "active";
    if (body.note) tenant.notes = String(body.note);
    await tenant.save();
    return ok({ success: true, subscriptionEndsAt: tenant.subscriptionEndsAt, subscriptionStatus: tenant.subscriptionStatus, plan: tenant.plan });
  } catch (error) { return fail(error); }
}
