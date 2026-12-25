import { Types } from "mongoose";
import { requireAuth, tenantFilter, tenantObjId } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { CustomerModel } from "@/lib/models/Customer";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok, parseId } from "@/lib/utils/api";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("customers.update");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid customer ID"), 400);
    await connectDB();
    const body = await request.json();
    const allowed = ["none", "contacted", "promise", "dispute", "no_response"];
    const status = String(body.followUpStatus || "none");
    if (!allowed.includes(status)) return fail(new Error("Invalid follow-up status"), 400);

    const customer = await CustomerModel.findOneAndUpdate(
      { _id: id, ...tenantFilter(user) },
      { $set: { followUpStatus: status, nextFollowUpAt: body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null, updatedBy: new Types.ObjectId(user.id) } },
      { new: true }
    );
    if (!customer) return fail(new Error("Customer not found"), 404);

    await AuditLogModel.create({ tenantId: tenantObjId(user), actorUserId: new Types.ObjectId(user.id), action: "customers.followup", entityType: "Customer", entityId: id, meta: { followUpStatus: status } });
    return ok({ success: true, followUpStatus: customer.followUpStatus });
  } catch (error) { return fail(error); }
}
