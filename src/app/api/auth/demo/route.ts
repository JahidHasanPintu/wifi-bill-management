import { fail } from "@/lib/utils/api";

export async function POST() {
  return fail(new Error("Demo login is disabled in SaaS mode"), 404);
}
