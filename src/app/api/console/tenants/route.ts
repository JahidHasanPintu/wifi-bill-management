import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { createTenantWithOwner } from "@/lib/platform/tenant-provision";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET(request: Request) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const status = searchParams.get("status") || "";
    const sub = searchParams.get("subscriptionStatus") || "";
    const filter: Record<string, unknown> = {};
    if (status && status !== "all") filter.status = status;
    if (sub && sub !== "all") filter.subscriptionStatus = sub;
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|]/g, "\$&");
      filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { slug: { $regex: escaped, $options: "i" } }, { ownerEmail: { $regex: escaped, $options: "i" } }, { ownerPhone: { $regex: escaped, $options: "i" } }];
    }
    const tenants = await TenantModel.find(filter).sort({ createdAt: -1 }).lean();
    return ok(serialize({ items: tenants.map((t) => ({ ...t, _id: String(t._id) })) }));
  } catch (error) { return fail(error); }
}

export async function POST(request: Request) {
  try {
    await requireConsoleAdmin();
    const body = await request.json();
    const { tenant } = await createTenantWithOwner({
      name: String(body.name || ""),
      slug: String(body.slug || ""),
      ownerName: String(body.ownerName || ""),
      ownerEmail: String(body.ownerEmail || ""),
      ownerPhone: String(body.ownerPhone || ""),
      ownerPassword: String(body.ownerPassword || ""),
      plan: (body.plan || "monthly") as "monthly" | "yearly" | "trial",
      subscriptionEndsAt: body.subscriptionEndsAt || null,
      trialEndsAt: body.trialEndsAt || null,
      notes: String(body.notes || ""),
    });
    return ok({ id: String(tenant._id), slug: tenant.slug }, 201);
  } catch (error) { return fail(error); }
}
