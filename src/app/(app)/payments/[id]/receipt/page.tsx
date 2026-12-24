"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Printer, Wifi } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatDateTime, formatMoney } from "@/lib/utils/format";

interface ReceiptData {
  payment: {
    receiptNo: string; customerNameSnapshot: string; wifiIdSnapshot: string;
    amount: number; method: string; reference: string; paidAt: string; note: string;
  };
  allocations: { amount: number; billId: string }[];
  business: Record<string, unknown>;
}

export default function ReceiptPage() {
  const params = useParams<{ id: string }>();
  const { t, locale } = useApp();
  const [data, setData] = useState<ReceiptData | null>(null);

  useEffect(() => {
    fetch(`/api/payments/${params.id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d.payment ? d : null));
  }, [params.id]);

  const businessName = String(data?.business.businessName || "NetBill ISP");
  const businessPhone = String(data?.business.businessPhone || "");
  const businessAddress = String(data?.business.businessAddress || "");

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="no-print flex items-center justify-between">
        <Link href="/payments" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-700">
          <ArrowLeft className="h-4 w-4" /> {t("nav.payments")}
        </Link>
        <button onClick={() => window.print()} className="btn-primary"><Printer className="h-4 w-4" /> {t("action.print")}</button>
      </div>

      {data ? (
        <div className="card print-card p-6 sm:p-9">
          <div className="flex items-start justify-between gap-4 pb-6 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-brand-600 text-white grid place-items-center"><Wifi className="h-6 w-6" /></div>
              <div>
                <div className="text-lg font-bold text-slate-900">{businessName}</div>
                <div className="text-xs text-slate-500">{businessAddress}</div>
                {businessPhone && <div className="text-xs text-slate-500">{businessPhone}</div>}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs uppercase tracking-wider text-slate-400">{t("payments.receiptTitle")}</div>
              <div className="font-mono text-sm font-bold text-brand-700 mt-1">{data.payment.receiptNo}</div>
            </div>
          </div>

          <div className="py-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-400">{t("table.customer")}</div>
              <div className="font-semibold text-slate-900 mt-1">{data.payment.customerNameSnapshot}</div>
              <div className="text-xs text-slate-500 font-mono">{data.payment.wifiIdSnapshot}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">{t("table.date")}</div>
              <div className="font-medium text-slate-800 mt-1">{formatDateTime(data.payment.paidAt, locale)}</div>
              <div className="text-xs text-slate-500">{t(`method.${data.payment.method}` as "method.cash")}</div>
            </div>
          </div>

          <div className="rounded-xl bg-brand-50/70 border border-brand-100 p-5 flex items-center justify-between">
            <div>
              <div className="text-xs text-brand-700">{t("payments.amount")}</div>
              <div className="text-xs text-slate-500 mt-0.5">{data.payment.reference ? `${t("payments.reference")}: ${data.payment.reference}` : ""}</div>
            </div>
            <div className="text-2xl font-bold text-brand-800">{formatMoney(data.payment.amount, locale)}</div>
          </div>

          {data.payment.note && <p className="text-xs text-slate-500 mt-4">{t("table.notes")}: {data.payment.note}</p>}
          <div className="mt-10 pt-4 border-t border-slate-100 flex justify-between text-xs text-slate-400">
            <span>{t("app.name")} · {t("app.subtitle")}</span>
            <span>{t("chart.paid")} ✓</span>
          </div>
        </div>
      ) : <div className="card p-10 text-center text-sm text-slate-400">{t("common.loading")}</div>}
    </div>
  );
}
