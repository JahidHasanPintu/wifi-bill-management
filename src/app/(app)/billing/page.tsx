"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Search, RotateCcw, ReceiptText, Download, Sparkles } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { EmptyState, Modal, PageHeader, StatusBadge } from "@/components/ui";
import { currentPeriod, formatDate, formatLocalizedNumber, formatMoney, periodLabel } from "@/lib/utils/format";
import { downloadCsv } from "@/lib/utils/format";

interface BillRow {
  _id: string; customerNameSnapshot: string; wifiIdSnapshot: string; period: string;
  issueDate: string; dueDate: string; totalAmount: number; paidAmount: number;
  balance: number; status: string;
}

interface Preview {
  period: string; willCreate: number; alreadyExists: number; totalAmount: number;
}

export default function BillingPage() {
  const { t, locale, toast, refreshMeta } = useApp();
  const [period, setPeriod] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<BillRow[]>([]);
  const [summary, setSummary] = useState({ totalAmount: 0, paidAmount: 0, balance: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [genOpen, setGenOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (period) params.set("period", period);
      if (status) params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/billing?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setItems(d.items || []);
        setSummary(d.summary || { totalAmount: 0, paidAmount: 0, balance: 0, count: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, [period, status, q]);

  useEffect(() => { void load(); }, [load]);

  async function openGenerate() {
    const p = period || currentPeriod();
    setGenOpen(true);
    setPreview(null);
    const res = await fetch("/api/billing/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ period: p, dueDay: 10 }),
    });
    if (res.ok) setPreview(await res.json());
  }

  async function confirmGenerate() {
    if (!preview) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/billing/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period: preview.period, dueDay: 10 }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error);
      toast(`${formatLocalizedNumber(d.created, locale)} ${t("billing.created")}`);
      await refreshMeta();
      setGenOpen(false);
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setGenerating(false);
    }
  }

  function exportCsv() {
    downloadCsv(`netbill-invoices-${period || currentPeriod()}.csv`, [
      ["Customer", "WiFi ID", "Period", "Issue Date", "Due Date", "Total", "Paid", "Balance", "Status"],
      ...items.map((b) => [
        b.customerNameSnapshot, b.wifiIdSnapshot, b.period,
        String(b.issueDate).slice(0, 10), String(b.dueDate).slice(0, 10),
        String(b.totalAmount), String(b.paidAmount), String(b.balance), b.status,
      ]),
    ]);
    toast(t("reports.exported"));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("billing.title")}
        subtitle={t("billing.subtitle")}
        actions={
          <>
            <button onClick={exportCsv} className="btn-secondary"><Download className="h-4 w-4" /> <span className="hidden sm:inline">{t("action.export")}</span></button>
            <button onClick={openGenerate} className="btn-primary"><Sparkles className="h-4 w-4" /> {t("action.generateBills")}</button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t("common.total"), value: formatMoney(summary.totalAmount, locale), tone: "text-slate-900" },
          { label: t("chart.paid"), value: formatMoney(summary.paidAmount, locale), tone: "text-emerald-600" },
          { label: t("table.dueAmount"), value: formatMoney(summary.balance, locale), tone: "text-red-600" },
          { label: t("common.total"), value: formatLocalizedNumber(summary.count, locale), tone: "text-brand-700" },
        ].map((s, i) => (
          <div key={i} className="card p-4 sm:p-5">
            <div className="text-xs text-slate-400">{s.label}</div>
            <div className={`text-xl sm:text-2xl font-bold mt-1.5 ${s.tone}`}>{s.value}</div>
          </div>
        ))}
      </div>

      <section className="card overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row gap-2.5 border-b border-slate-100">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("filter.searchCustomer")} className="input pl-9" />
          </div>
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="input lg:w-44" title={t("billing.selectPeriod")} />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input lg:w-40">
            <option value="">{t("filter.allStatus")}</option>
            {(["unpaid", "partial", "paid", "overdue", "void"] as const).map((s) => (
              <option key={s} value={s}>{t(`status.${s}` as "status.paid")}</option>
            ))}
          </select>
          <button onClick={() => { setQ(""); setPeriod(""); setStatus(""); }} className="btn-secondary shrink-0"><RotateCcw className="h-4 w-4" /></button>
        </div>
        <div className="table-scroll overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-3">{t("table.customer")}</th>
                <th className="px-4 py-3">{t("table.wifiId")}</th>
                <th className="px-4 py-3">{t("table.period")}</th>
                <th className="px-4 py-3">{t("table.dueDate")}</th>
                <th className="px-4 py-3">{t("table.amount")}</th>
                <th className="px-4 py-3">{t("table.dueAmount")}</th>
                <th className="px-5 py-3">{t("table.status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-semibold text-slate-800">{b.customerNameSnapshot}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-brand-700">{b.wifiIdSnapshot}</td>
                  <td className="px-4 py-3.5">{periodLabel(b.period, locale)}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-500">{formatDate(b.dueDate, locale)}</td>
                  <td className="px-4 py-3.5">{formatMoney(b.totalAmount, locale)}</td>
                  <td className={`px-4 py-3.5 font-semibold ${b.balance > 0 ? "text-red-600" : "text-slate-700"}`}>{formatMoney(b.balance, locale)}</td>
                  <td className="px-5 py-3.5"><StatusBadge status={b.status} /></td>
                </tr>
              ))}
              {!loading && items.length === 0 && <tr><td colSpan={7}><EmptyState icon={<ReceiptText className="h-6 w-6" />} title={t("billing.noBills")} /></td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <Modal open={genOpen} onClose={() => setGenOpen(false)} title={t("billing.generate")} subtitle={t("billing.generateSub")}>
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <label className="label">{t("billing.selectPeriod")}</label>
            <input
              type="month"
              value={preview?.period || period || currentPeriod()}
              onChange={(e) => {
                setPeriod(e.target.value);
                void fetch("/api/billing/preview", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ period: e.target.value, dueDay: 10 }),
                }).then((r) => r.json()).then(setPreview);
              }}
              className="input mt-1.5"
            />
          </div>
          {preview ? (
            <div className="rounded-2xl bg-brand-50 border border-brand-100 p-4 space-y-2.5">
              <div className="flex justify-between text-sm"><span className="text-slate-600">{t("billing.willCreate")}</span><span className="font-bold text-brand-700">{formatLocalizedNumber(preview.willCreate, locale)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-600">{t("billing.alreadyExists")}</span><span className="font-semibold text-slate-700">{formatLocalizedNumber(preview.alreadyExists, locale)}</span></div>
              <div className="flex justify-between text-sm pt-2 border-t border-brand-100"><span className="text-slate-600">{t("billing.totalAmount")}</span><span className="font-bold text-slate-900">{formatMoney(preview.totalAmount, locale)}</span></div>
            </div>
          ) : <div className="py-6 text-center text-sm text-slate-400">{t("common.loading")}</div>}
          <p className="text-xs text-slate-500">{t("billing.confirmText")}</p>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button onClick={() => setGenOpen(false)} className="btn-secondary">{t("action.cancel")}</button>
            <button onClick={confirmGenerate} disabled={!preview || preview.willCreate === 0 || generating} className="btn-primary">
              <Plus className="h-4 w-4" /> {generating ? t("common.loading") : t("action.confirm")}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
