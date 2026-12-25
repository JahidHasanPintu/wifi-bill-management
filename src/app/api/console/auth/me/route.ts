import { getConsoleAdmin } from "@/lib/auth/console";
import { ok } from "@/lib/utils/api";

export async function GET() {
  const admin = await getConsoleAdmin();
  return ok({ admin });
}
