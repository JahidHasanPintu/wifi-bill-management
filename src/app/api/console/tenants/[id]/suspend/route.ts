import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { fail, ok } from "@/lib/utils/api";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const status = body.status === "active" ? "active" : "suspended";
    const tenant = await TenantModel.findByIdAndUpdate(id, { $set: { status, subscriptionStatus: status === "suspended" ? "suspended" : "active" } }, { new: true });
    if (!tenant) return fail(new Error("Tenant not found"), 404);
    return ok({ success: true, status: tenant.status, subscriptionStatus: tenant.subscriptionStatus });
  } catch (error) { return fail(error); }
}
