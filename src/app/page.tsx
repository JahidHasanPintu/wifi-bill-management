import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/guard";

export default async function HomePage() {
  const user = await getAuthUser();
  redirect(user ? "/dashboard" : "/login");
}
