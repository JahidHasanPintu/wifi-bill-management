import { getAuthUser } from "@/lib/auth/guard";
import { ok, fail } from "@/lib/utils/api";

export async function GET() {
  try {
    return ok({ user: await getAuthUser() });
  } catch (error) {
    return fail(error);
  }
}
