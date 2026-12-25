import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db/mongoose";
import { PlatformAdminModel } from "@/lib/models/PlatformAdmin";
import { PlatformSettingModel } from "@/lib/models/PlatformSetting";

const DEFAULT_ADMIN_EMAIL = "jahidhasanpintu82@gmai.com";
const DEFAULT_ADMIN_PASSWORD = "Str0ng@pass";

export async function ensurePlatformBootstrap() {
  await connectDB();

  let admin = await PlatformAdminModel.findOne({ email: DEFAULT_ADMIN_EMAIL });
  if (!admin) {
    const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);
    admin = await PlatformAdminModel.create({
      name: "Jahid Hasan Pintu",
      email: DEFAULT_ADMIN_EMAIL,
      passwordHash,
      isActive: true,
    });
  }

  const setting = await PlatformSettingModel.findOne({ key: "support" });
  if (!setting) {
    await PlatformSettingModel.create({
      key: "support",
      value: {
        phone: "",
        whatsapp: "",
        email: DEFAULT_ADMIN_EMAIL,
        note: "Contact support to renew your subscription.",
      },
    });
  }

  return admin;
}
