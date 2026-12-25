import { Types } from "mongoose";
import { requireAuth, tenantFilter, tenantObjId } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { BillModel } from "@/lib/models/Bill";
import { CustomerModel } from "@/lib/models/Customer";
import { PackageModel } from "@/lib/models/Package";
import { PaymentModel } from "@/lib/models/Payment";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { customerSchema, parseBangladeshPhoneOrThrow } from "@/lib/validation/schemas";
import { refreshBillStatuses } from "@/lib/services/ledger";
import { fail, ok, parseId, serialize } from "@/lib/utils/api";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("customers.view");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid customer ID"), 400);
    await connectDB();
    await refreshBillStatuses(user.tenantId);
    const tf = tenantFilter(user);

    const customer = await CustomerModel.findOne({ _id: id, ...tf }).lean();
    if (!customer) return fail(new Error("Customer not found"), 404);

    const [bills, payments, area, pkg] = await Promise.all([
      BillModel.find({ customerId: customer._id, ...tf }).sort({ period: -1, createdAt: -1 }).lean(),
      PaymentModel.find({ customerId: customer._id, ...tf }).sort({ paidAt: -1 }).lean(),
      AreaModel.findOne({ _id: customer.areaId, ...tf }).lean(),
      customer.packageId ? PackageModel.findOne({ _id: customer.packageId, ...tf }).lean() : Promise.resolve(null),
    ]);

    return ok(
      serialize({
        customer: {
          ...customer,
          _id: String(customer._id),
          areaName: area?.name || "—",
          areaNameBn: (area as { nameBn?: string } | null)?.nameBn || "",
          packageLabel: pkg?.speedLabel || "—",
          packageName: pkg?.name || "—",
          due: bills.filter((b) => ["unpaid", "partial", "overdue"].includes(b.status)).reduce((s, b) => s + b.balance, 0),
        },
        bills: bills.map((b) => ({ ...b, _id: String(b._id) })),
        payments: payments.map((p) => ({ ...p, _id: String(p._id) })),
      })
    );
  } catch (error) {
    return fail(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("customers.update");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid customer ID"), 400);
    await connectDB();
    const tf = tenantFilter(user);
    const t = tenantObjId(user);

    const body = customerSchema.partial().parse(await request.json());
    const customer = await CustomerModel.findOne({ _id: id, ...tf });
    if (!customer) return fail(new Error("Customer not found"), 404);

    if (body.wifiId) {
      const wifiId = body.wifiId.toUpperCase().trim();
      const dup = await CustomerModel.findOne({ tenantId: t, wifiId, _id: { $ne: customer._id } });
      if (dup) return fail(new Error(`WiFi ID ${wifiId} already exists`), 409);
      const oldWifiId = customer.wifiId;
      customer.wifiId = wifiId;
      await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(user.id), action: "customers.change_wifi_id", entityType: "Customer", entityId: id, meta: { oldWifiId, newWifiId: wifiId } });
    }
    if (body.name !== undefined) customer.name = body.name;
    if (body.phone !== undefined) { customer.phone = body.phone; customer.phoneIntl = parseBangladeshPhoneOrThrow(body.phone); }
    if (body.alternatePhone !== undefined) customer.alternatePhone = body.alternatePhone;
    if (body.address !== undefined) customer.address = body.address;
    if (body.areaId !== undefined && Types.ObjectId.isValid(body.areaId)) customer.areaId = new Types.ObjectId(body.areaId);
    if (body.packageId !== undefined) customer.packageId = body.packageId && Types.ObjectId.isValid(body.packageId) ? new Types.ObjectId(body.packageId) : null;
    if (body.monthlyCharge !== undefined) customer.monthlyCharge = body.monthlyCharge;
    if (body.connectionDate !== undefined) customer.connectionDate = new Date(body.connectionDate);
    if (body.dueDay !== undefined) customer.dueDay = body.dueDay;
    if (body.status !== undefined) customer.status = body.status;
    if (body.notes !== undefined) customer.notes = body.notes;
    if (body.assignedCollectorId !== undefined) customer.assignedCollectorId = body.assignedCollectorId && Types.ObjectId.isValid(body.assignedCollectorId) ? new Types.ObjectId(body.assignedCollectorId) : null;

    customer.updatedBy = new Types.ObjectId(user.id);
    await customer.save();
    await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(user.id), action: "customers.update", entityType: "Customer", entityId: id, meta: { name: customer.name, wifiId: customer.wifiId } });
    return ok(serialize(customer));
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth("customers.archive");
    const { id } = await params;
    if (!parseId(id)) return fail(new Error("Invalid customer ID"), 400);
    await connectDB();
    const t = tenantObjId(user);
    const customer = await CustomerModel.findOne({ _id: id, ...tenantFilter(user) });
    if (!customer) return fail(new Error("Customer not found"), 404);
    customer.archivedAt = new Date();
    customer.status = "disconnected";
    customer.updatedBy = new Types.ObjectId(user.id);
    await customer.save();
    await AuditLogModel.create({ tenantId: t, actorUserId: new Types.ObjectId(user.id), action: "customers.archive", entityType: "Customer", entityId: id, meta: { wifiId: customer.wifiId } });
    return ok({ success: true });
  } catch (error) {
    return fail(error);
  }
}
