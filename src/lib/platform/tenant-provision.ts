import bcrypt from "bcryptjs";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db/mongoose";
import { TenantModel } from "@/lib/models/Tenant";
import { RoleModel } from "@/lib/models/Role";
import { UserModel } from "@/lib/models/User";
import { SettingModel } from "@/lib/models/Setting";
import { AreaModel } from "@/lib/models/Area";
import { PackageModel } from "@/lib/models/Package";
import { ROLE_DEFINITIONS } from "@/lib/permissions";

function slugify(input: string) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `tenant-${Date.now().toString().slice(-6)}`;
}

export async function createTenantWithOwner(input: {
  name: string;
  slug?: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone?: string;
  ownerPassword: string;
  plan: "monthly" | "yearly" | "trial";
  subscriptionEndsAt?: string | null;
  trialEndsAt?: string | null;
  notes?: string;
}) {
  await connectDB();
  const slug = slugify(input.slug || input.name);
  const exists = await TenantModel.findOne({ slug }).lean();
  if (exists) throw new Error("Tenant slug already exists");
  const emailExists = await UserModel.findOne({ email: input.ownerEmail.toLowerCase().trim() }).lean();
  if (emailExists) throw new Error("Owner email is already in use");

  const now = new Date();
  const trialEndsAt = input.plan === "trial" ? new Date(input.trialEndsAt || new Date(now.getTime() + 14 * 86400000).toISOString()) : null;
  const subscriptionEndsAt = input.plan === "trial" ? trialEndsAt : (input.subscriptionEndsAt ? new Date(input.subscriptionEndsAt) : new Date(now.getTime() + (input.plan === "yearly" ? 365 : 30) * 86400000));
  const subscriptionStatus = input.plan === "trial" ? "trial" : "active";

  const tenant = await TenantModel.create({
    name: input.name.trim(),
    slug,
    status: "active",
    plan: input.plan,
    subscriptionStatus,
    trialEndsAt,
    subscriptionEndsAt,
    ownerName: input.ownerName.trim(),
    ownerEmail: input.ownerEmail.toLowerCase().trim(),
    ownerPhone: input.ownerPhone || "",
    notes: input.notes || "",
  });

  const t = tenant._id as Types.ObjectId;
  const roleDocs = await RoleModel.insertMany(ROLE_DEFINITIONS.map((r) => ({
    tenantId: t, name: r.name, nameBn: r.nameBn, slug: r.slug, description: r.description, permissions: r.permissions, isSystemRole: true,
  })));
  const roleBySlug = new Map(roleDocs.map((r) => [r.slug, r]));
  const superRole = roleBySlug.get("super_admin");
  if (!superRole) throw new Error("Super admin role missing");

  const passwordHash = await bcrypt.hash(input.ownerPassword, 10);
  const owner = await UserModel.create({
    tenantId: t,
    name: input.ownerName.trim(),
    email: input.ownerEmail.toLowerCase().trim(),
    phone: input.ownerPhone || "",
    passwordHash,
    roleIds: [superRole._id],
    isActive: true,
    isTenantOwner: true,
  });

  await SettingModel.create({
    tenantId: t,
    key: "general",
    value: {
      businessName: input.name.trim(),
      businessPhone: input.ownerPhone || "",
      businessAddress: "",
      graceDays: 5,
      receiptPrefix: "RCP",
      templates: {
        bn: "আসসালামু আলাইকুম {name}, আপনার {amount} টাকার WiFi বিল ({wifiId}) বাকি আছে।",
        en: "Hello {name}, your WiFi bill for {wifiId} is due: {amount} BDT.",
      },
    },
  });

  // starter area/package so tenant can use immediately
  await AreaModel.create({ tenantId: t, name: "Main Area", nameBn: "প্রধান এলাকা", code: "MAIN" });
  await PackageModel.create({ tenantId: t, name: "Basic 10 Mbps", speedLabel: "10 Mbps", monthlyPrice: 500 });

  return { tenant, ownerId: String(owner._id) };
}
