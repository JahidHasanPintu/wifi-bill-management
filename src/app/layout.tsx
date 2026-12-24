import type { Metadata } from "next";
import { Inter, Hind_Siliguri } from "next/font/google";
import { cookies } from "next/headers";
import { AppProvider } from "@/components/providers/AppProvider";
import { getAuthUser } from "@/lib/auth/guard";
import type { Locale } from "@/lib/i18n/dictionaries";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const hind = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NetBill — ISP Billing & Collection",
  description: "Professional WiFi bill collection and ISP customer management",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get("netbill_locale")?.value;
  const locale: Locale = savedLocale === "en" ? "en" : "bn";
  const user = await getAuthUser();

  return (
    <html lang={locale} className={`${inter.variable} ${hind.variable} ${locale === "bn" ? "font-bengali" : ""}`}>
      <body className="font-sans">
        <AppProvider initialUser={user} initialLocale={locale}>{children}</AppProvider>
      </body>
    </html>
  );
}
