import { requireConsoleAdmin } from "@/lib/auth/console";
import { connectDB } from "@/lib/db/mongoose";
import { PlatformSettingModel } from "@/lib/models/PlatformSetting";
import { fail, ok } from "@/lib/utils/api";

export async function GET() {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const setting = await PlatformSettingModel.findOne({ key: "support" }).lean();
    return ok({ settings: setting?.value || {} });
  } catch (error) { return fail(error); }
}

export async function PUT(request: Request) {
  try {
    await requireConsoleAdmin();
    await connectDB();
    const body = await request.json();
    const value = {
      phone: String(body.phone || ""),
      whatsapp: String(body.whatsapp || ""),
      email: String(body.email || ""),
      note: String(body.note || ""),
      message: String(body.message || "Hello, I want to renew my NetBill ISP subscription."),
    };
    await PlatformSettingModel.findOneAndUpdate({ key: "support" }, { $set: { value } }, { upsert: true });
    return ok({ settings: value });
  } catch (error) { return fail(error); }
}
