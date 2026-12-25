import { redirect } from "next/navigation";
import { getConsoleAdmin } from "@/lib/auth/console";

export default async function ConsoleProtectedLayout({ children }: { children: React.ReactNode }) {
  const admin = await getConsoleAdmin();
  if (!admin) redirect("/console/login");
  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b bg-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex items-center justify-between gap-4">
          <div>
            <div className="text-sm font-semibold text-brand-700">NetBill Console</div>
            <div className="text-xs text-slate-500">SaaS system admin</div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600 hidden sm:inline">{admin.email}</span>
            <form action="/api/console/auth/logout" method="post">
              <button className="btn-secondary !py-2 !px-3" formAction={async () => { "use server"; const { cookies } = await import("next/headers"); const { CONSOLE_COOKIE } = await import("@/lib/auth/session"); (await cookies()).set(CONSOLE_COOKIE, "", { path: "/", maxAge: 0 }); redirect("/console/login"); }}>Logout</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
