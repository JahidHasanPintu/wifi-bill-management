import { connectDB } from "@/lib/db/mongoose";
import { PlatformSettingModel } from "@/lib/models/PlatformSetting";
import { ok, fail } from "@/lib/utils/api";

export async function GET() {
  try {
    await connectDB();
    const setting = await PlatformSettingModel.findOne({ key: "support" }).lean();
    const value = (setting?.value || {}) as Record<string, string>;
    return ok({
      phone: value.phone || "+8801712345678",
      whatsapp: value.whatsapp || "+8801712345678",
      message: value.message || "Hello, I want to renew my NetBill ISP subscription.",
    });
  } catch (error) {
    return fail(error);
  }
}
