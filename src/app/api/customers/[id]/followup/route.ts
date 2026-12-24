import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { CustomerModel } from "@/lib/models/Customer";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok, parseId } from "@/lib/utils/api";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("due.view");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid customer ID"), 400);
    await connectDB();
    const body = await request.json();
    const allowed = ["none", "contacted", "promise", "dispute", "no_response"];
    if (!allowed.includes(body.followUpStatus)) return fail(new Error("Invalid follow-up status"), 400);

    const customer = await CustomerModel.findById(id);
    if (!customer) return fail(new Error("Customer not found"), 404);
    customer.followUpStatus = body.followUpStatus;
    customer.nextFollowUpAt = body.nextFollowUpAt ? new Date(body.nextFollowUpAt) : null;
    customer.updatedBy = new Types.ObjectId(user.id);
    await customer.save();

    await AuditLogModel.create({
      actorUserId: new Types.ObjectId(user.id),
      action: "due.followup",
      entityType: "Customer",
      entityId: id,
      meta: { followUpStatus: customer.followUpStatus },
    });

    return ok({ success: true, followUpStatus: customer.followUpStatus });
  } catch (error) {
    return fail(error);
  }
}
