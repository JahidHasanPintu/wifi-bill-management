import { cookies } from "next/headers";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/User";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { authUserFromDb } from "@/lib/auth/helpers";
import { ok, fail } from "@/lib/utils/api";

export async function POST() {
  try {
    await connectDB();
    const user = await UserModel.findOne({ email: "admin@netbill.local", isActive: true });
    if (!user) return fail(new Error("Demo admin account is not seeded yet. Run npm run seed."), 404);
    const token = await signSession({ sub: String(user._id), name: user.name, email: user.email });
    const cookieStore = await cookies();
    cookieStore.set("netbill_session", token, sessionCookieOptions);
    return ok({ user: await authUserFromDb(user) });
  } catch (error) {
    return fail(error);
  }
}
