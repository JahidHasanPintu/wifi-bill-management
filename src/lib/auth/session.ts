import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "netbill_session";
export const CONSOLE_COOKIE = "netbill_console_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "netbill-isp-dev-secret-do-not-use-in-production";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  sub: string;
  name: string;
  email: string;
  tenantId?: string;
  tenantSlug?: string;
  tenantDb?: string;
}

export interface ConsoleSessionPayload {
  sub: string;
  name: string;
  email: string;
  kind: "console";
}

async function sign(payload: Record<string, unknown>) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secretKey());
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return sign({ ...payload, kind: "tenant" });
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || payload.kind !== "tenant") return null;
    return {
      sub: String(payload.sub),
      name: String(payload.name || ""),
      email: String(payload.email || ""),
      tenantId: payload.tenantId ? String(payload.tenantId) : undefined,
      tenantSlug: payload.tenantSlug ? String(payload.tenantSlug) : undefined,
      tenantDb: payload.tenantDb ? String(payload.tenantDb) : undefined,
    };
  } catch {
    return null;
  }
}

export async function signConsoleSession(payload: Omit<ConsoleSessionPayload, "kind">): Promise<string> {
  return sign({ ...payload, kind: "console" });
}

export async function verifyConsoleSession(token: string | undefined): Promise<ConsoleSessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub || payload.kind !== "console") return null;
    return {
      sub: String(payload.sub),
      name: String(payload.name || ""),
      email: String(payload.email || ""),
      kind: "console",
    };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};
