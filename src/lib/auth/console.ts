import { cookies } from "next/headers";
import { connectDB } from "@/lib/db/mongoose";
import { PlatformAdminModel } from "@/lib/models/PlatformAdmin";
import { CONSOLE_COOKIE, verifyConsoleSession } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/guard";

export interface ConsoleAdmin {
  id: string;
  name: string;
  email: string;
}

export async function getConsoleAdmin(): Promise<ConsoleAdmin | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(CONSOLE_COOKIE)?.value;
  const session = await verifyConsoleSession(token);
  if (!session) return null;
  await connectDB();
  const admin = await PlatformAdminModel.findById(session.sub).lean();
  if (!admin || !admin.isActive) return null;
  return { id: String(admin._id), name: admin.name, email: admin.email };
}

export async function requireConsoleAdmin(): Promise<ConsoleAdmin> {
  const admin = await getConsoleAdmin();
  if (!admin) throw new AuthError("Console authentication required", 401);
  return admin;
}
