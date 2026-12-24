"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClockAlert, Search, RotateCcw, Banknote, MessageCircle, Phone } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { PaymentModal } from "@/components/customers/PaymentModal";
import { cn, formatDate, formatLocalizedNumber, formatMoney } from "@/lib/utils/format";
import { telHref, whatsappHref } from "@/lib/utils/phone";

interface DueCustomer {
  _id: string; name: string; wifiId: string; phoneIntl: string; address: string;
  areaName: string; areaNameBn: string; due: number; overdue: number;
  daysOverdue: number; agingBucket: string; dueDate: string | null;
  lastPaymentAt: string | null; followUpStatus: string; status: string;
}

interface DueData {
  items: DueCustomer[];
  summary: {
    totalDue: number; overdueCount: number; dueCount: number;
    buckets: Record<string, number>; bucketAmounts: Record<string, number>;
  };
}

export default function DuePage() {
  const { t, locale, meta, toast } = useApp();
  const [q, setQ] = useState("");
  const [areaId, setAreaId] = useState("");
  const [aging, setAging] = useState("");
  const [data, setData] = useState<DueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [payCustomer, setPayCustomer] = useState<DueCustomer | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (areaId) {
        const name = meta?.areas.find((a) => a._id === areaId)?.name;
        if (name) params.set("areaId", areaId);
      }
      if (aging) params.set("aging", aging);
      const res = await fetch(`/api/due?${params.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [q, areaId, aging, meta]);

  useEffect(() => { void load(); }, [load]);

  async function updateFollowUp(c: DueCustomer, status: string) {
    const res = await fetch(`/api/customers/${c._id}/followup`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ followUpStatus: status }),
    });
    if (res.ok) {
      toast(t("due.followUpSaved"));
      void load();
    }
  }

  const bucketKeys = ["notDue", "1to7", "8to30", "31to60", "60plus"] as const;

  return (
    <div className="space-y-6">
      <PageHeader title={t("due.title")} subtitle={t("due.subtitle")} />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-5">
          <div className="text-sm text-slate-500">{t("due.totalDue")}</div>
          <div className="text-2xl sm:text-3xl font-bold text-red-600 mt-2">{formatMoney(data?.summary.totalDue || 0, locale)}</div>
          <div className="text-xs text-slate-400 mt-1">{formatLocalizedNumber(data?.summary.dueCount || 0, locale)} {t("table.customers")}</div>
        </div>
        <div className="card p-5">
          <div className="text-sm text-slate-500">{t("due.overdueCount")}</div>
          <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-2">{formatLocalizedNumber(data?.summary.overdueCount || 0, locale)}</div>
          <div className="text-xs text-slate-400 mt-1">{t("kpi.needFollowUp")}</div>
        </div>
        <div className="card p-5 sm:col-span-2">
          <div className="text-sm text-slate-500 mb-3">{t("due.aging")}</div>
          <div className="grid grid-cols-5 gap-2">
            {bucketKeys.map((b) => (
              <button
                key={b}
                onClick={() => setAging(aging === b ? "" : b)}
                className={cn(
                  "rounded-xl border p-2 text-center transition",
                  aging === b ? "border-brand-500 bg-brand-50" : "border-slate-100 hover:border-brand-200"
                )}
              >
                <div className="text-sm font-bold text-slate-900">{formatLocalizedNumber(data?.summary.buckets[b] || 0, locale)}</div>
                <div className="text-[10px] text-slate-400 truncate">{t(`aging.${b}` as "aging.notDue")}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row gap-2.5 border-b border-slate-100">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filter.searchCustomer")} className="input pl-9" />
          </div>
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} className="input lg:w-44">
            <option value="">{t("filter.allAreas")}</option>
            {(meta?.areas || []).map((a) => <option key={a._id} value={a._id}>{locale === "bn" ? a.nameBn || a.name : a.name}</option>)}
          </select>
          <select value={aging} onChange={(e) => setAging(e.target.value)} className="input lg:w-44">
            <option value="">{t("due.aging")}</option>
            {bucketKeys.map((b) => <option key={b} value={b}>{t(`aging.${b}` as "aging.notDue")}</option>)}
          </select>
          <button onClick={() => { setQ(""); setAreaId(""); setAging(""); }} className="btn-secondary shrink-0"><RotateCcw className="h-4 w-4" /></button>
        </div>

        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[940px] text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("table.customer")}</th>
                <th className="px-4 py-3">{t("table.areaPackage")}</th>
                <th className="px-4 py-3">{t("table.dueAmount")}</th>
                <th className="px-4 py-3">{t("due.aging")}</th>
                <th className="px-4 py-3">{t("followUp.none")}</th>
                <th className="px-5 py-3 text-right">{t("table.quickActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.items || []).map((c, i) => (
                <tr key={c._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} index={i} />
                      <div>
                        <Link href={`/customers/${c._id}`} className="font-semibold text-slate-800 hover:text-brand-700">{c.name}</Link>
                        <div className="text-xs text-slate-400 font-mono">{c.wifiId}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div>{locale === "bn" ? c.areaNameBn || c.areaName : c.areaName}</div>
                    <div className="text-xs text-slate-400">{c.dueDate ? formatDate(c.dueDate, locale) : "—"}</div>
                  </td>
                  <td className="px-4 py-3.5 font-bold text-red-600">{formatMoney(c.due, locale)}</td>
                  <td className="px-4 py-3.5">
                    <span className={cn("badge", c.daysOverdue > 30 ? "bg-red-50 text-red-600" : c.daysOverdue > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600")}>
                      {c.daysOverdue > 0 ? `${formatLocalizedNumber(c.daysOverdue, locale)} ${t("daysOverdue")}` : t("aging.notDue")}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={c.followUpStatus || "none"}
                      onChange={(e) => void updateFollowUp(c, e.target.value)}
                      className="border border-slate-200 rounded-lg px-2 py-1.5 text-xs bg-white outline-none focus:border-brand-500"
                    >
                      {(["none", "contacted", "promise", "dispute", "no_response"] as const).map((s) => (
                        <option key={s} value={s}>{t(`followUp.${s}` as "followUp.none")}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1.5">
                      <a href={telHref(c.phoneIntl)} className="h-8 w-8 grid place-items-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100" title={t("action.call")}><Phone className="h-4 w-4" /></a>
                      <a href={whatsappHref(c.phoneIntl, t("due.whatsappTemplate", { name: c.name, amount: c.due }))} target="_blank" rel="noopener noreferrer" className="h-8 w-8 grid place-items-center rounded-lg bg-green-50 text-green-700 hover:bg-green-100" title={t("action.whatsapp")}><MessageCircle className="h-4 w-4" /></a>
                      <button onClick={() => setPayCustomer(c)} className="h-8 w-8 grid place-items-center rounded-lg bg-brand-50 text-brand-700 hover:bg-brand-100" title={t("action.recordPayment")}><Banknote className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && (data?.items.length || 0) === 0 && (
                <tr><td colSpan={6}><EmptyState icon={<ClockAlert className="h-6 w-6" />} title={t("due.noDue")} /></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PaymentModal
        open={!!payCustomer}
        onClose={() => setPayCustomer(null)}
        customer={payCustomer ? { _id: payCustomer._id, name: payCustomer.name, wifiId: payCustomer.wifiId, phoneIntl: payCustomer.phoneIntl, due: payCustomer.due } : null}
        onSaved={load}
      />
    </div>
  );
}
