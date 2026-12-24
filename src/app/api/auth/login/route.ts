import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db/mongoose";
import { UserModel } from "@/lib/models/User";
import { loginSchema } from "@/lib/validation/schemas";
import { signSession, sessionCookieOptions } from "@/lib/auth/session";
import { authUserFromDb } from "@/lib/auth/helpers";
import { ok, fail } from "@/lib/utils/api";

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    await connectDB();
    const user = await UserModel.findOne({ email: body.email.toLowerCase() }).select("+passwordHash");
    if (!user || !user.isActive || !(await bcrypt.compare(body.password, user.passwordHash))) {
      return fail(new Error("Invalid email or password"));
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = await signSession({ sub: String(user._id), name: user.name, email: user.email });
    const cookieStore = await cookies();
    cookieStore.set("netbill_session", token, sessionCookieOptions);

    return ok({ user: await authUserFromDb(user) });
  } catch (error) {
    return fail(error);
  }
}
