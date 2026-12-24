import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/guard";
import { ZodError } from "zod";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown, statusOverride?: number) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: statusOverride ?? error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message || "Invalid input", issues: error.issues },
      { status: statusOverride ?? 400 }
    );
  }
  const message = error instanceof Error ? error.message : "Something went wrong";
  const status = statusOverride ?? (/duplicate key|E11000/i.test(message) ? 409 : 500);
  console.error("[API ERROR]", error);
  return NextResponse.json({ error: message }, { status });
}

export function serialize<T>(doc: T): T {
  return JSON.parse(JSON.stringify(doc));
}

export function parseId(id: string): boolean {
  return /^[a-f\d]{24}$/i.test(id);
}
