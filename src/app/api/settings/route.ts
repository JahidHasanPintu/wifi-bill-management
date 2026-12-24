import { Types } from "mongoose";
import { requireAuth } from "@/lib/auth/guard";
import { connectDB } from "@/lib/db/mongoose";
import { AreaModel } from "@/lib/models/Area";
import { PackageModel } from "@/lib/models/Package";
import { SettingModel } from "@/lib/models/Setting";
import { AuditLogModel } from "@/lib/models/AuditLog";
import { fail, ok, serialize } from "@/lib/utils/api";

export async function GET() {
  try {
    await requireAuth("settings.manage");
    await connectDB();
    const [setting, packages, areas] = await Promise.all([
      SettingModel.findOne({ key: "general" }).lean(),
      PackageModel.find().sort({ monthlyPrice: 1 }).lean(),
      AreaModel.find().sort({ name: 1 }).lean(),
    ]);
    return ok(
      serialize({
        settings: setting?.value || {},
        packages: packages.map((p) => ({ ...p, _id: String(p._id) })),
        areas: areas.map((a) => ({ ...a, _id: String(a._id) })),
      })
    );
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    const actor = await requireAuth("settings.manage");
    await connectDB();
    const body = await request.json();
    const action = body.action || "general";

    if (action === "general") {
      const value = {
        businessName: String(body.businessName || "NetBill ISP"),
        businessPhone: String(body.businessPhone || ""),
        businessAddress: String(body.businessAddress || ""),
        graceDays: Number(body.graceDays || 5),
        receiptPrefix: String(body.receiptPrefix || "RCP").toUpperCase(),
        templates: body.templates || {
          bn: "আসসালামু আলাইকুম {name}, আপনার {amount} টাকার WiFi বিল বাকি আছে।",
          en: "Assalamu Alaikum {name}, your WiFi bill of {amount} BDT is due.",
        },
      };
      await SettingModel.findOneAndUpdate(
        { key: "general" },
        { $set: { value } },
        { upsert: true, new: true }
      );
      await AuditLogModel.create({
        actorUserId: new Types.ObjectId(actor.id),
        action: "settings.update",
        entityType: "Setting",
        entityId: "general",
      });
      return ok({ settings: value });
    }

    if (action === "addPackage") {
      if (!body.name || !body.speedLabel || Number(body.monthlyPrice) < 0) {
        return fail(new Error("Package name, speed and price are required"), 400);
      }
      const pkg = await PackageModel.create({
        name: String(body.name).trim(),
        speedLabel: String(body.speedLabel).trim(),
        monthlyPrice: Number(body.monthlyPrice),
      });
      return ok(serialize(pkg), 201);
    }

    if (action === "deletePackage") {
      await PackageModel.findByIdAndUpdate(body.id, { isActive: false });
      return ok({ success: true });
    }

    if (action === "addArea") {
      if (!body.name || !body.code) return fail(new Error("Area name and code are required"), 400);
      const area = await AreaModel.create({
        name: String(body.name).trim(),
        nameBn: String(body.nameBn || body.name).trim(),
        code: String(body.code).trim().toUpperCase(),
      });
      return ok(serialize(area), 201);
    }

    if (action === "deleteArea") {
      await AreaModel.findByIdAndUpdate(body.id, { isActive: false });
      return ok({ success: true });
    }

    return fail(new Error("Unknown action"), 400);
  } catch (error) {
    return fail(error);
  }
}
