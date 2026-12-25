import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";
import { PlatformAdminModel } from "@/lib/models/PlatformAdmin";
import { ensurePlatformBootstrap } from "@/lib/platform/bootstrap";
import { CONSOLE_COOKIE, signConsoleSession, sessionCookieOptions } from "@/lib/auth/session";
import { fail } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    await connectDB();
    await ensurePlatformBootstrap();
    const body = await request.json();
    const email = String(body.email || "").toLowerCase().trim();
    const password = String(body.password || "");
    if (!email || !password) return fail(new Error("Email and password are required"), 400);

    const admin = await PlatformAdminModel.findOne({ email }).select("+passwordHash");
    if (!admin || !admin.isActive) return fail(new Error("Invalid credentials"), 401);
    const match = await bcrypt.compare(password, admin.passwordHash);
    if (!match) return fail(new Error("Invalid credentials"), 401);

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = await signConsoleSession({ sub: String(admin._id), name: admin.name, email: admin.email });
    const res = NextResponse.json({ ok: true, admin: { id: String(admin._id), name: admin.name, email: admin.email } });
    res.cookies.set(CONSOLE_COOKIE, token, sessionCookieOptions);
    return res;
  } catch (error) {
    return fail(error);
  }
}
