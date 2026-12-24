import {
  LayoutDashboard, Users, ReceiptText, Wallet, ClockAlert, BarChart3,
  ShieldCheck, Settings, type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "@/lib/i18n/dictionaries";

export interface NavItem {
  href: string;
  key: TranslationKey;
  icon: LucideIcon;
}

export const WORKSPACE_NAV: NavItem[] = [
  { href: "/dashboard", key: "nav.dashboard", icon: LayoutDashboard },
  { href: "/customers", key: "nav.customers", icon: Users },
  { href: "/billing", key: "nav.billing", icon: ReceiptText },
  { href: "/payments", key: "nav.payments", icon: Wallet },
  { href: "/due", key: "nav.due", icon: ClockAlert },
  { href: "/reports", key: "nav.reports", icon: BarChart3 },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/staff", key: "nav.staff", icon: ShieldCheck },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

export const ALL_NAV = [...WORKSPACE_NAV, ...ADMIN_NAV];

export function pageTitleKey(pathname: string): TranslationKey {
  const match = ALL_NAV.find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
  return match?.key || "nav.dashboard";
}
