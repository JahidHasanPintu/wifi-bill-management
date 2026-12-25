"use client";

import React, { useEffect, useState } from "react";
import { Building2, Plus, RefreshCw, Search, ShieldBan, ShieldCheck, KeyRound, Trash2, CalendarClock, LogOut, Phone } from "lucide-react";

type Tenant = {
  _id: string; name: string; slug: string; status: "active" | "suspended"; plan: string;
  subscriptionStatus: "trial" | "active" | "expired" | "suspended"; subscriptionEndsAt?: string | null; trialEndsAt?: string | null;
  ownerName: string; ownerEmail: string; ownerPhone: string; createdAt?: string;
};
type TenantDetail = Tenant & { metrics: { customers: number; totalBilled: number; totalCollected: number; due: number; payments: number } };
const fmtMoney = (n: number) => `৳${Number(n || 0).toLocaleString("en-BD")}`;

export default function ConsolePage() {
  const [items, setItems] = useState<Tenant[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [sub, setSub] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState<TenantDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [create, setCreate] = useState({ name: "", slug: "", ownerName: "", ownerEmail: "", ownerPhone: "", ownerPassword: "", plan: "monthly", notes: "" });
  const [busy, setBusy] = useState("");
  const [support, setSupport] = useState({ phone: "", whatsapp: "", email: "", note: "", message: "" });
  const [supportSaving, setSupportSaving] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const params = new URLSearchParams(); if (q) params.set("q", q); if (status !== "all") params.set("status", status); if (sub !== "all") params.set("subscriptionStatus", sub);
      const res = await fetch(`/api/console/tenants?${params}`, { cache: "no-store" });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Failed to load tenants");
      setItems(data.items || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); } finally { setLoading(false); }
  }
  async function loadSupport() {
    try {
      const res = await fetch("/api/console/settings", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.settings) setSupport({ phone: data.settings.phone || "", whatsapp: data.settings.whatsapp || "", email: data.settings.email || "", note: data.settings.note || "", message: data.settings.message || "" });
    } catch { /* ignore */ }
  }
  useEffect(() => { void load(); void loadSupport(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function openDetail(id: string) {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/console/tenants/${id}`, { cache: "no-store" });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Failed");
      setSelected(data.tenant);
    } catch (e) { setError(e instanceof Error ? e.message : "Failed to load tenant"); } finally { setDetailLoading(false); }
  }

  async function createTenant(e: React.FormEvent) {
    e.preventDefault(); setBusy("create"); setError(""); setNotice("");
    try {
      const res = await fetch("/api/console/tenants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(create) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Create failed");
      setShowCreate(false); setCreate({ name: "", slug: "", ownerName: "", ownerEmail: "", ownerPhone: "", ownerPassword: "", plan: "monthly", notes: "" });
      setNotice("Tenant created."); await load(); if (data.id) await openDetail(data.id);
    } catch (e) { setError(e instanceof Error ? e.message : "Create failed"); } finally { setBusy(""); }
  }

  async function action(id: string, path: string, body?: unknown, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(path); setError(""); setNotice("");
    try {
      const res = await fetch(`/api/console/tenants/${id}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Action failed");
      setNotice("Updated."); await load(); await openDetail(id);
    } catch (e) { setError(e instanceof Error ? e.message : "Action failed"); } finally { setBusy(""); }
  }

  async function resetPassword(id: string) {
    const password = window.prompt("New super-admin password (min 6 chars):");
    if (!password) return;
    await action(id, "reset-password", { password });
  }
  async function extend(id: string, mode: "monthly" | "yearly" | "custom") {
    let body: Record<string, unknown> = { mode };
    if (mode === "custom") { const date = window.prompt("New subscription end date (YYYY-MM-DD):"); if (!date) return; body = { mode: "custom", subscriptionEndsAt: date }; }
    await action(id, "extend", body);
  }
  async function hardReset(id: string) {
    const confirm = window.prompt("Type RESET to permanently delete tenant data (keeps tenant + owner):");
    if (confirm !== "RESET") return;
    await action(id, "hard-reset", { confirm }, "This will permanently delete tenant data. Continue?");
  }
  async function saveSupport(e: React.FormEvent) {
    e.preventDefault(); setSupportSaving(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/console/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(support) });
      const data = await res.json(); if (!res.ok) throw new Error(data.error || "Save failed");
      setSupport({ phone: data.settings.phone || "", whatsapp: data.settings.whatsapp || "", email: data.settings.email || "", note: data.settings.note || "", message: data.settings.message || "" });
      setNotice("Support contact updated.");
    } catch (e) { setError(e instanceof Error ? e.message : "Save failed"); } finally { setSupportSaving(false); }
  }
  async function logout() {
    await fetch("/api/console/auth/logout", { method: "POST" });
    window.location.href = "/console/login";
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-slate-900">Tenants</h1><p className="text-sm text-slate-500">Create ISP accounts, control subscriptions, and manage tenant access.</p></div>
        <div className="flex gap-2">
          <button onClick={() => void load()} className="btn-secondary"><RefreshCw className="h-4 w-4" />Refresh</button>
          <button onClick={() => setShowCreate(true)} className="btn-primary"><Plus className="h-4 w-4" />New Tenant</button>
          <button onClick={() => void logout()} className="btn-secondary"><LogOut className="h-4 w-4" />Logout</button>
        </div>
      </div>
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</div>}

      <div className="card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="relative md:col-span-2"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" /><input className="input !pl-9" placeholder="Search name, slug, email, phone" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void load()} /></label>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
        <select className="input" value={sub} onChange={(e) => setSub(e.target.value)}><option value="all">All subscriptions</option><option value="trial">Trial</option><option value="active">Active</option><option value="expired">Expired</option><option value="suspended">Suspended</option></select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-5">
        <div className="card overflow-hidden"><div className="overflow-x-auto"><table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-slate-500"><tr><th className="text-left px-4 py-3 font-medium">Tenant</th><th className="text-left px-4 py-3 font-medium">Owner</th><th className="text-left px-4 py-3 font-medium">Subscription</th><th className="text-left px-4 py-3 font-medium">End</th><th className="text-left px-4 py-3 font-medium">Status</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>
            : items.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No tenants found.</td></tr>
            : items.map((t) => (
              <tr key={t._id} className="border-t hover:bg-slate-50 cursor-pointer" onClick={() => void openDetail(t._id)}>
                <td className="px-4 py-3"><div className="font-semibold text-slate-800 flex items-center gap-2"><Building2 className="h-4 w-4 text-slate-400" />{t.name}</div><div className="text-xs text-slate-500">{t.slug}</div></td>
                <td className="px-4 py-3"><div className="text-slate-800">{t.ownerName}</div><div className="text-xs text-slate-500">{t.ownerEmail}</div><div className="text-xs text-slate-500">{t.ownerPhone || "—"}</div></td>
                <td className="px-4 py-3"><span className="capitalize">{t.subscriptionStatus}</span> <span className="text-slate-400">/ {t.plan}</span></td>
                <td className="px-4 py-3 text-slate-600">{(t.subscriptionEndsAt || t.trialEndsAt) ? new Date((t.subscriptionEndsAt || t.trialEndsAt) as string).toLocaleDateString() : "—"}</td>
                <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${t.status === "active" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>{t.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table></div></div>

        <div className="card p-5">
          {!selected ? <div className="text-sm text-slate-400 py-16 text-center">{detailLoading ? "Loading..." : "Select a tenant to manage."}</div> : (
            <div className="space-y-4">
              <div><div className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Tenant</div><h2 className="text-xl font-bold text-slate-900 mt-1">{selected.name}</h2><p className="text-sm text-slate-500">{selected.slug}</p></div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Customers</div><div className="font-bold text-slate-900 text-lg">{selected.metrics.customers}</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Collected</div><div className="font-bold text-slate-900 text-lg">{fmtMoney(selected.metrics.totalCollected)}</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Billed</div><div className="font-bold text-slate-900 text-lg">{fmtMoney(selected.metrics.totalBilled)}</div></div>
                <div className="rounded-xl bg-slate-50 p-3"><div className="text-slate-500">Due</div><div className="font-bold text-amber-700 text-lg">{fmtMoney(selected.metrics.due)}</div></div>
              </div>
              <div className="rounded-xl border border-slate-200 p-4 text-sm space-y-2">
                <div className="flex justify-between gap-3"><span className="text-slate-500">Owner</span><span className="font-medium text-slate-800 text-right">{selected.ownerName}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Email</span><span className="font-medium text-slate-800 text-right">{selected.ownerEmail}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Phone</span><span className="font-medium text-slate-800 text-right">{selected.ownerPhone || "—"}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Plan</span><span className="font-medium text-slate-800 capitalize">{selected.plan}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Subscription</span><span className="font-medium text-slate-800 capitalize">{selected.subscriptionStatus}</span></div>
                <div className="flex justify-between gap-3"><span className="text-slate-500">Ends</span><span className="font-medium text-slate-800">{(selected.subscriptionEndsAt || selected.trialEndsAt) ? new Date((selected.subscriptionEndsAt || selected.trialEndsAt) as string).toLocaleString() : "—"}</span></div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button disabled={!!busy} onClick={() => void action(selected._id, "suspend", { status: selected.status === "active" ? "suspended" : "active" })} className="btn-secondary justify-center">{selected.status === "active" ? <ShieldBan className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}{selected.status === "active" ? "Suspend" : "Activate"}</button>
                <button disabled={!!busy} onClick={() => void resetPassword(selected._id)} className="btn-secondary justify-center"><KeyRound className="h-4 w-4" />Reset Password</button>
                <button disabled={!!busy} onClick={() => void extend(selected._id, "monthly")} className="btn-secondary justify-center"><CalendarClock className="h-4 w-4" />+1 Month</button>
                <button disabled={!!busy} onClick={() => void extend(selected._id, "yearly")} className="btn-secondary justify-center"><CalendarClock className="h-4 w-4" />+1 Year</button>
                <button disabled={!!busy} onClick={() => void extend(selected._id, "custom")} className="btn-secondary justify-center col-span-2">Set Custom End Date</button>
                <button disabled={!!busy} onClick={() => void hardReset(selected._id)} className="btn-secondary justify-center col-span-2 !text-red-700 !border-red-200 hover:!bg-red-50"><Trash2 className="h-4 w-4" />Hard Reset Tenant Data</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4"><Phone className="h-4 w-4 text-brand-700" /><h2 className="text-lg font-semibold text-slate-900">Manual Renewal Contact (shown to blocked tenants)</h2></div>
        <form onSubmit={saveSupport} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block"><span className="text-sm font-medium text-slate-700">Support phone</span><input className="input mt-1" value={support.phone} onChange={(e) => setSupport({ ...support, phone: e.target.value })} placeholder="+8801..." /></label>
          <label className="block"><span className="text-sm font-medium text-slate-700">WhatsApp number</span><input className="input mt-1" value={support.whatsapp} onChange={(e) => setSupport({ ...support, whatsapp: e.target.value })} placeholder="+8801..." /></label>
          <label className="block"><span className="text-sm font-medium text-slate-700">Support email</span><input className="input mt-1" value={support.email} onChange={(e) => setSupport({ ...support, email: e.target.value })} placeholder="support@example.com" /></label>
          <label className="block"><span className="text-sm font-medium text-slate-700">WhatsApp prefilled message</span><input className="input mt-1" value={support.message} onChange={(e) => setSupport({ ...support, message: e.target.value })} placeholder="Hello, I want to renew..." /></label>
          <label className="block md:col-span-2"><span className="text-sm font-medium text-slate-700">Note</span><input className="input mt-1" value={support.note} onChange={(e) => setSupport({ ...support, note: e.target.value })} placeholder="Shown/internal note" /></label>
          <div className="md:col-span-2 flex justify-end"><button disabled={supportSaving} className="btn-primary">{supportSaving ? "Saving..." : "Save Contact Info"}</button></div>
        </form>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setShowCreate(false)}>
          <form onClick={(e) => e.stopPropagation()} onSubmit={createTenant} className="w-full max-w-2xl bg-white rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-slate-900">Create Tenant</h2><button type="button" className="btn-ghost" onClick={() => setShowCreate(false)}>Close</button></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block"><span className="text-sm font-medium text-slate-700">Business name</span><input className="input mt-1" value={create.name} onChange={(e) => setCreate({ ...create, name: e.target.value })} required /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Slug (optional)</span><input className="input mt-1" value={create.slug} onChange={(e) => setCreate({ ...create, slug: e.target.value })} placeholder="acme-isp" /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Owner name</span><input className="input mt-1" value={create.ownerName} onChange={(e) => setCreate({ ...create, ownerName: e.target.value })} required /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Owner email</span><input className="input mt-1" type="email" value={create.ownerEmail} onChange={(e) => setCreate({ ...create, ownerEmail: e.target.value })} required /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Owner phone</span><input className="input mt-1" value={create.ownerPhone} onChange={(e) => setCreate({ ...create, ownerPhone: e.target.value })} /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Owner password</span><input className="input mt-1" type="text" value={create.ownerPassword} onChange={(e) => setCreate({ ...create, ownerPassword: e.target.value })} required minLength={6} /></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Plan</span><select className="input mt-1" value={create.plan} onChange={(e) => setCreate({ ...create, plan: e.target.value })}><option value="monthly">Monthly</option><option value="yearly">Yearly</option><option value="trial">Trial (14 days)</option></select></label>
              <label className="block"><span className="text-sm font-medium text-slate-700">Notes</span><input className="input mt-1" value={create.notes} onChange={(e) => setCreate({ ...create, notes: e.target.value })} /></label>
            </div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button><button disabled={busy === "create"} className="btn-primary">{busy === "create" ? "Creating..." : "Create tenant"}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
