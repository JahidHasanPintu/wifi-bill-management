import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth/guard";
import { getTenantSubscriptionState } from "@/lib/auth/guard";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser();
  if (!user) redirect("/login");
  const sub = await getTenantSubscriptionState(user.tenantId);
  if (!sub.usable) redirect("/subscription-blocked");
  const { AppShell } = await import("@/components/layout/AppShell");
  return <AppShell>{children}</AppShell>;
}
