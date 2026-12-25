"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, ShieldCheck, Users as UsersIcon, Check, X, KeyRound } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Modal, PageHeader, StatusBadge } from "@/components/ui";

interface StaffUser {
  _id: string; name: string; email: string; phone: string; isActive: boolean;
  roleIds: string[]; roleNames: string[]; roleNamesBn: string[]; lastLoginAt: string | null;
}
interface RoleItem {
  _id: string; name: string; nameBn: string; slug: string; description: string;
  permissions: string[]; isSystemRole: boolean;
}
interface StaffData {
  users: StaffUser[]; roles: RoleItem[]; permissions: string[];
}

export default function StaffPage() {
  const { t, locale, toast, refreshMeta } = useApp();
  const [data, setData] = useState<StaffData | null>(null);
  const [tab, setTab] = useState<"members" | "roles">("members");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", roleIds: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [pwUser, setPwUser] = useState<StaffUser | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/staff", { cache: "no-store" });
    if (res.ok) setData(await res.json());
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(t("staff.created"));
      await refreshMeta();
      setOpen(false);
      setForm({ name: "", email: "", phone: "", password: "", roleIds: [] });
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: StaffUser) {
    const res = await fetch("/api/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u._id, isActive: !u.isActive }),
    });
    if (res.ok) void load();
    else { const d = await res.json(); toast(d.error || t("toast.error"), "error"); }
  }

  async function resetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!pwUser) return;
    setSavingPw(true);
    try {
      const res = await fetch("/api/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pwUser._id, password: newPassword }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(t("staff.passwordUpdated"));
      setPwUser(null);
      setNewPassword("");
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("staff.title")}
        subtitle={t("staff.subtitle")}
        actions={<button onClick={() => setOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> {t("staff.addMember")}</button>}
      />

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {([
          { key: "members", label: t("staff.members"), icon: UsersIcon },
          { key: "roles", label: t("staff.roles"), icon: ShieldCheck },
        ] as const).map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.key} onClick={() => setTab(item.key)} className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === item.key ? "bg-brand-600 text-white" : "text-slate-500 hover:text-slate-800"}`}>
              <Icon className="h-4 w-4" /> {item.label}
            </button>
          );
        })}
      </div>

      {tab === "members" ? (
        <section className="card overflow-hidden">
          <div className="table-scroll overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-5 py-3">{t("table.customer")}</th><th className="px-4 py-3">{t("staff.email")}</th><th className="px-4 py-3">{t("staff.role")}</th><th className="px-4 py-3">{t("table.status")}</th><th className="px-5 py-3 text-right"></th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.users || []).map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-semibold text-slate-800">{u.name}</td>
                    <td className="px-4 py-3.5 text-slate-500">{u.email}</td>
                    <td className="px-4 py-3.5">{locale === "bn" ? u.roleNamesBn.join(", ") : u.roleNames.join(", ")}</td>
                    <td className="px-4 py-3.5"><StatusBadge status={u.isActive ? "active" : "disconnected"} /></td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => { setPwUser(u); setNewPassword(""); }} className="btn-secondary py-1.5 px-3 text-xs">
                          <KeyRound className="h-3.5 w-3.5" /> {t("staff.resetPassword")}
                        </button>
                        <button onClick={() => void toggleActive(u)} className="btn-secondary py-1.5 px-3 text-xs">
                          {u.isActive ? t("staff.inactive") : t("staff.active")}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {(data?.roles || []).map((r) => (
            <section key={r._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">{locale === "bn" ? r.nameBn : r.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{r.description}</p>
                </div>
                <span className="badge bg-brand-50 text-brand-700">{r.permissions.length} {locale === "bn" ? "অনুমতি" : "perms"}</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-4">
                {r.permissions.map((p) => (
                  <span key={p} className="rounded-lg bg-slate-50 border border-slate-200/80 px-2 py-1 text-[11px] font-mono text-slate-600">{p}</span>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={t("staff.addMember")}>
        <form onSubmit={createUser} className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="label">{t("table.customer")} *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input mt-1.5" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label">{t("staff.email")} *</label>
              <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input mt-1.5" />
            </div>
            <div>
              <label className="label">{t("customer.mobile")}</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input mt-1.5" />
            </div>
          </div>
          <div>
            <label className="label">{t("staff.password")} *</label>
            <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("staff.role")} *</label>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(data?.roles || []).map((r) => {
                const checked = form.roleIds.includes(r._id);
                return (
                  <button
                    type="button"
                    key={r._id}
                    onClick={() => setForm({ ...form, roleIds: checked ? form.roleIds.filter((id) => id !== r._id) : [...form.roleIds, r._id] })}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${checked ? "border-brand-500 bg-brand-50 text-brand-800 font-semibold" : "border-slate-200 text-slate-600"}`}
                  >
                    <span className={`h-4 w-4 rounded grid place-items-center ${checked ? "bg-brand-600 text-white" : "border border-slate-300"}`}>
                      {checked ? <Check className="h-3 w-3" /> : <X className="h-2.5 w-2.5 text-transparent" />}
                    </span>
                    {locale === "bn" ? r.nameBn : r.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">{t("action.cancel")}</button>
            <button type="submit" disabled={saving || form.roleIds.length === 0} className="btn-primary">{saving ? t("common.loading") : t("action.save")}</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!pwUser} onClose={() => { setPwUser(null); setNewPassword(""); }} title={t("staff.resetPassword")} subtitle={pwUser ? `${pwUser.name} · ${pwUser.email}` : undefined}>
        <form onSubmit={resetPassword} className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="label">{t("staff.newPassword")} *</label>
            <input required type="password" minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input mt-1.5" />
          </div>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => { setPwUser(null); setNewPassword(""); }} className="btn-secondary">{t("action.cancel")}</button>
            <button type="submit" disabled={savingPw} className="btn-primary">{savingPw ? t("common.loading") : t("action.save")}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
