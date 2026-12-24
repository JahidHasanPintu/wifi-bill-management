import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/guard";
import { AppShell } from "@/components/layout/AppShell";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  return <AppShell>{children}</AppShell>;
}
