"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { Modal } from "@/components/ui";
import { formatMoney } from "@/lib/utils/format";

export interface PaymentCustomer {
  _id: string;
  name: string;
  wifiId: string;
  phoneIntl: string;
  due: number;
}

export function PaymentModal({
  open,
  onClose,
  customer,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  customer?: PaymentCustomer | null;
  onSaved?: () => void;
}) {
  const { t, locale, refreshMeta, toast } = useApp();
  const [customers, setCustomers] = useState<PaymentCustomer[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PaymentCustomer | null>(customer || null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 16));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelected(customer || null);
    setAmount("");
    setMethod("cash");
    setReference("");
    setNote("");
    setPaidAt(new Date().toISOString().slice(0, 16));
    fetch("/api/customers?limit=100", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setCustomers(d.items || []))
      .catch(() => setCustomers([]));
  }, [open, customer]);

  const filtered = customers.filter((c) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return [c.name, c.wifiId, c.phoneIntl].some((v) => String(v).toLowerCase().includes(q));
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selected._id,
          amount: Number(amount),
          method,
          reference,
          paidAt,
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");
      toast(t("payments.recorded"));
      await refreshMeta();
      onSaved?.();
      onClose();
    } catch (err) {
      toast(err instanceof Error ? err.message : t("toast.error"), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t("payments.newTitle")} subtitle={t("payments.newSub")}>
      <form onSubmit={submit} className="p-5 sm:p-6 space-y-4">
        {!customer && (
          <div>
            <label className="label">{t("payments.selectCustomer")} *</label>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("payments.searchCustomer")} className="input mt-1.5" />
            <div className="mt-2 max-h-40 overflow-y-auto table-scroll rounded-xl border border-slate-200 divide-y divide-slate-100">
              {filtered.slice(0, 30).map((c) => (
                <button
                  type="button"
                  key={c._id}
                  onClick={() => { setSelected(c); setAmount(String(c.due || "")); }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-brand-50 ${selected?._id === c._id ? "bg-brand-50" : ""}`}
                >
                  <div>
                    <div className="font-semibold text-slate-800">{c.name}</div>
                    <div className="text-xs text-slate-400 font-mono">{c.wifiId}</div>
                  </div>
                  <div className={`text-xs font-semibold ${c.due > 0 ? "text-red-600" : "text-emerald-600"}`}>
                    {c.due > 0 ? formatMoney(c.due, locale) : t("status.paid")}
                  </div>
                </button>
              ))}
              {filtered.length === 0 && <div className="py-4 text-center text-xs text-slate-400">{t("table.noResults")}</div>}
            </div>
          </div>
        )}
        {customer && (
          <div className="rounded-xl bg-brand-50 border border-brand-100 px-4 py-3 flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-slate-900">{customer.name}</div>
              <div className="text-xs text-brand-700 font-mono">{customer.wifiId}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">{t("customer.currentBalance")}</div>
              <div className="text-sm font-bold text-red-600">{formatMoney(customer.due, locale)}</div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">{t("payments.amount")} *</label>
            <input required type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="800" className="input mt-1.5 font-semibold" />
          </div>
          <div>
            <label className="label">{t("payments.method")}</label>
            <select value={method} onChange={(e) => setMethod(e.target.value)} className="input mt-1.5">
              {(["cash", "bkash", "nagad", "rocket", "bank", "other"] as const).map((m) => (
                <option key={m} value={m}>{t(`method.${m}` as "method.cash")}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">{t("payments.reference")}</label>
            <input value={reference} onChange={(e) => setReference(e.target.value)} className="input mt-1.5" />
          </div>
          <div>
            <label className="label">{t("payments.paidAt")}</label>
            <input type="datetime-local" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className="input mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">{t("payments.note")}</label>
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className="input mt-1.5 resize-none" />
          </div>
        </div>
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button type="button" onClick={onClose} className="btn-secondary">{t("action.cancel")}</button>
          <button type="submit" disabled={saving || !selected} className="btn-primary">{saving ? t("common.loading") : t("action.save")}</button>
        </div>
      </form>
    </Modal>
  );
}
