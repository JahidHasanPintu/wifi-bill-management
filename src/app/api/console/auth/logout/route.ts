import { NextResponse } from "next/server";
import { CONSOLE_COOKIE } from "@/lib/auth/session";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(CONSOLE_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
