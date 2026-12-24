"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, BarChart3, RotateCcw } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { EmptyState, PageHeader } from "@/components/ui";
import { formatDate, formatDateTime, formatLocalizedNumber, formatMoney } from "@/lib/utils/format";

interface ReportData {
  summary: {
    totalCollected: number; totalBilled: number; totalDue: number; paymentCount: number;
    billCount: number; activeCustomers: number; suspendedCustomers: number; collectionRate: number;
  };
  methodBreakdown: { method: string; amount: number; count: number }[];
  areaBreakdown: { areaId: string; areaName: string; areaNameBn: string; customers: number; collected: number; due: number }[];
  collectorBreakdown: { collectorId: string; name: string; customers: number; collected: number; payments: number }[];
  ledger: { type: "bill" | "payment"; date: string; customerName: string; wifiId: string; reference: string; debit: number; credit: number }[];
}

const PRESETS = ["today", "thisWeek", "thisMonth", "lastMonth", "custom"] as const;
type Preset = (typeof PRESETS)[number];

function presetDates(preset: Preset): { from: string; to: string } {
  const now = new Date();
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const to = fmt(now);
  if (preset === "today") return { from: to, to };
  if (preset === "thisWeek") {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return { from: fmt(start), to };
  }
  if (preset === "thisMonth") return { from: fmt(new Date(now.getFullYear(), now.getMonth(), 1)), to };
  if (preset === "lastMonth") {
    return {
      from: fmt(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      to: fmt(new Date(now.getFullYear(), now.getMonth(), 0)),
    };
  }
  return { from: "", to: "" };
}

export default function ReportsPage() {
  const { t, locale, meta, toast } = useApp();
  const [preset, setPreset] = useState<Preset>("thisMonth");
  const [from, setFrom] = useState(() => presetDates("thisMonth").from);
  const [to, setTo] = useState(() => presetDates("thisMonth").to);
  const [areaId, setAreaId] = useState("");
  const [method, setMethod] = useState("");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      if (areaId) params.set("areaId", areaId);
      if (method) params.set("method", method);
      const res = await fetch(`/api/reports?${params.toString()}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [from, to, areaId, method]);

  useEffect(() => { void load(); }, [load]);

  function setPresetValue(p: Preset) {
    setPreset(p);
    const d = presetDates(p);
    setFrom(d.from);
    setTo(d.to);
  }

  function exportReport() {
    const rows: (string | number)[][] = [
      [t("reports.collectionSummary")],
      [t("payments.totalCollected"), data?.summary.totalCollected || 0],
      [t("kpi.billedThisMonth"), data?.summary.totalBilled || 0],
      [t("kpi.totalOutstanding"), data?.summary.totalDue || 0],
      [],
      [t("reports.areaBreakdown")],
      [t("customer.area"), t("table.customers"), t("kpi.collectedThisMonth"), t("table.dueAmount")],
      ...(data?.areaBreakdown || []).map((a) => [a.areaName, a.customers, a.collected, a.due]),
      [],
      [t("reports.ledger")],
      [t("table.date"), t("table.customer"), t("table.wifiId"), t("table.receipt"), t("table.amount")],
      ...(data?.ledger || []).map((l) => [String(l.date).slice(0, 10), l.customerName, l.wifiId, l.reference, l.debit || l.credit]),
    ];
    const escape = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + rows.map((r) => r.map(escape).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `netbill-report-${from || "all"}-${to || ""}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(t("reports.exported"));
  }

  const maxMethod = Math.max(1, ...(data?.methodBreakdown.map((m) => m.amount) || [1]));

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("reports.title")}
        subtitle={t("reports.subtitle")}
        actions={<button onClick={exportReport} className="btn-primary"><Download className="h-4 w-4" /> {t("reports.exportCsv")}</button>}
      />

      <section className="card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setPresetValue(p)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${preset === p ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            >
              {t(`filter.${p}` as "filter.today")}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <input type="date" value={from} onChange={(e) => { setPreset("custom"); setFrom(e.target.value); }} className="input" />
          <input type="date" value={to} onChange={(e) => { setPreset("custom"); setTo(e.target.value); }} className="input" />
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)} className="input">
            <option value="">{t("filter.allAreas")}</option>
            {(meta?.areas || []).map((a) => <option key={a._id} value={a._id}>{locale === "bn" ? a.nameBn || a.name : a.name}</option>)}
          </select>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="input">
            <option value="">{t("filter.allMethods")}</option>
            {(["cash", "bkash", "nagad", "rocket", "bank", "other"] as const).map((m) => <option key={m} value={m}>{t(`method.${m}` as "method.cash")}</option>)}
          </select>
        </div>
      </section>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: t("payments.totalCollected"), value: formatMoney(data?.summary.totalCollected || 0, locale), tone: "text-emerald-600" },
          { label: t("kpi.billedThisMonth"), value: formatMoney(data?.summary.totalBilled || 0, locale), tone: "text-slate-900" },
          { label: t("kpi.totalOutstanding"), value: formatMoney(data?.summary.totalDue || 0, locale), tone: "text-red-600" },
          { label: t("kpi.collectionRate"), value: `${formatLocalizedNumber(data?.summary.collectionRate || 0, locale)}%`, tone: "text-brand-700" },
        ].map((s) => (
          <div key={s.label} className="card p-5">
            <div className="text-xs text-slate-500">{s.label}</div>
            <div className={`text-xl sm:text-2xl font-bold mt-2 ${s.tone}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="card p-5 sm:p-6">
          <h3 className="font-bold text-slate-900">{t("reports.methodBreakdown")}</h3>
          <div className="mt-5 space-y-3.5">
            {(data?.methodBreakdown || []).map((m) => (
              <div key={m.method}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">{t(`method.${m.method}` as "method.cash")}</span>
                  <span className="font-semibold text-slate-900">{formatMoney(m.amount, locale)} <span className="text-slate-400 font-normal">· {formatLocalizedNumber(m.count, locale)}</span></span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(m.amount / maxMethod) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="font-bold text-slate-900">{t("reports.areaBreakdown")}</h3></div>
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-5 py-2.5">{t("customer.area")}</th><th className="px-4 py-2.5">{t("table.customers")}</th><th className="px-4 py-2.5">{t("kpi.collectedThisMonth")}</th><th className="px-5 py-2.5">{t("table.dueAmount")}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.areaBreakdown || []).map((a) => (
                  <tr key={a.areaId}>
                    <td className="px-5 py-3 font-medium">{locale === "bn" ? a.areaNameBn || a.areaName : a.areaName}</td>
                    <td className="px-4 py-3">{formatLocalizedNumber(a.customers, locale)}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">{formatMoney(a.collected, locale)}</td>
                    <td className="px-5 py-3 font-semibold text-red-600">{formatMoney(a.due, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {(data?.collectorBreakdown.length || 0) > 0 && (
        <section className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="font-bold text-slate-900">{t("reports.collectorBreakdown")}</h3></div>
          <div className="table-scroll overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
                <tr><th className="px-5 py-2.5">{t("table.collector")}</th><th className="px-4 py-2.5">{t("table.customers")}</th><th className="px-4 py-2.5">{t("payments.count")}</th><th className="px-5 py-2.5">{t("payments.totalCollected")}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.collectorBreakdown || []).map((c) => (
                  <tr key={c.collectorId}>
                    <td className="px-5 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3">{formatLocalizedNumber(c.customers, locale)}</td>
                    <td className="px-4 py-3">{formatLocalizedNumber(c.payments, locale)}</td>
                    <td className="px-5 py-3 font-semibold text-emerald-600">{formatMoney(c.collected, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">{t("reports.ledger")}</h3>
          <button onClick={() => { setPresetValue("thisMonth"); setAreaId(""); setMethod(""); }} className="btn-ghost text-xs"><RotateCcw className="h-3.5 w-3.5" /> {t("filter.reset")}</button>
        </div>
        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-400">
              <tr><th className="px-5 py-2.5">{t("table.date")}</th><th className="px-4 py-2.5">{t("table.customer")}</th><th className="px-4 py-2.5">{t("table.receipt")}</th><th className="px-4 py-2.5">{t("table.amount")}</th><th className="px-5 py-2.5">{t("table.status")}</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.ledger || []).map((l, i) => (
                <tr key={i} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 text-xs text-slate-500">{l.type === "payment" ? formatDateTime(l.date, locale) : formatDate(l.date, locale)}</td>
                  <td className="px-4 py-3"><div className="font-medium">{l.customerName}</div><div className="text-xs text-slate-400 font-mono">{l.wifiId}</div></td>
                  <td className="px-4 py-3 font-mono text-xs text-brand-700">{l.reference}</td>
                  <td className={`px-4 py-3 font-semibold ${l.credit > 0 ? "text-emerald-600" : "text-slate-800"}`}>{l.credit > 0 ? "+ " : ""}{formatMoney(l.credit || l.debit, locale)}</td>
                  <td className="px-5 py-3"><span className={`badge ${l.credit > 0 ? "bg-emerald-50 text-emerald-700" : "bg-brand-50 text-brand-700"}`}>{l.credit > 0 ? t("chart.paid") : t("action.generateBills")}</span></td>
                </tr>
              ))}
              {!loading && (data?.ledger.length || 0) === 0 && <tr><td colSpan={5}><EmptyState icon={<BarChart3 className="h-6 w-6" />} title={t("table.noResults")} /></td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
