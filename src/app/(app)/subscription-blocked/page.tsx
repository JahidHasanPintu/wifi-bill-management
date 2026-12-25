"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, MessageCircle, Phone, LogOut, ShieldOff } from "lucide-react";

type TenantStatus = {
  tenant?: { name: string; status: string; subscriptionStatus: string; plan: string; subscriptionEndsAt: string | null; trialEndsAt: string | null };
  usable?: boolean;
  reason?: "expired" | "suspended" | null;
  contact?: { phone: string; whatsapp: string; message: string };
};

export default function SubscriptionBlockedPage() {
  const [data, setData] = useState<TenantStatus | null>(null);
  useEffect(() => {
    void (async () => {
      const [statusRes, contactRes] = await Promise.all([
        fetch("/api/tenant/status", { cache: "no-store" }),
        fetch("/api/public/contact", { cache: "no-store" }),
      ]);
      const status = statusRes.ok ? await statusRes.json() : {};
      const contact = contactRes.ok ? await contactRes.json() : {};
      setData({ ...status, contact });
    })();
  }, []);

  const reason = data?.reason || (data?.tenant?.status === "suspended" ? "suspended" : "expired");
  const title = reason === "suspended" ? "Account suspended" : "Subscription expired";
  const desc = reason === "suspended"
    ? "Your ISP account has been suspended. Please contact support to restore access."
    : "Your subscription has expired. Renew to continue using NetBill ISP.";
  const end = data?.tenant?.subscriptionStatus === "trial" ? data?.tenant?.trialEndsAt : data?.tenant?.subscriptionEndsAt;
  const wa = data?.contact?.whatsapp || "";
  const waLink = wa ? `https://wa.me/${wa.replace(/[^\d]/g, "")}?text=${encodeURIComponent(data?.contact?.message || "Hello, I want to renew my NetBill subscription.")}` : "#";

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
      <div className="w-full max-w-lg card p-8 text-center">
        <div className={`mx-auto h-14 w-14 rounded-2xl grid place-items-center ${reason === "suspended" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"}`}>
          {reason === "suspended" ? <ShieldOff className="h-7 w-7" /> : <AlertTriangle className="h-7 w-7" />}
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{desc}</p>

        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm space-y-2">
          <div className="flex justify-between gap-4"><span className="text-slate-500">Account</span><span className="font-semibold text-slate-800">{data?.tenant?.name || "—"}</span></div>
          <div className="flex justify-between gap-4"><span className="text-slate-500">Status</span><span className={`font-semibold ${reason === "suspended" ? "text-red-600" : "text-amber-600"}`}>{reason}</span></div>
          <div className="flex justify-between gap-4"><span className="text-slate-500">Plan</span><span className="font-semibold text-slate-800">{data?.tenant?.plan || "—"}</span></div>
          <div className="flex justify-between gap-4"><span className="text-slate-500">End date</span><span className="font-semibold text-slate-800">{end ? new Date(end).toLocaleString() : "—"}</span></div>
        </div>

        <div className="mt-6 space-y-2">
          {data?.contact?.phone && (
            <a href={`tel:${data.contact.phone}`} className="btn-secondary w-full justify-center"><Phone className="h-4 w-4" /> Call: {data.contact.phone}</a>
          )}
          {wa && (
            <a href={waLink} target="_blank" rel="noreferrer" className="btn-primary w-full justify-center"><MessageCircle className="h-4 w-4" /> WhatsApp for renewal</a>
          )}
          <button onClick={logout} className="btn-ghost w-full justify-center"><LogOut className="h-4 w-4" /> Logout</button>
        </div>
      </div>
    </div>
  );
}
