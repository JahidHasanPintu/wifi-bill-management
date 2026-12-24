"use client";

import React from "react";
import Link from "next/link";
import { Phone, MessageCircle, Banknote, ArrowUpRight } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatMoney } from "@/lib/utils/format";
import { telHref, whatsappHref } from "@/lib/utils/phone";

export function ContactActions({
  customerId,
  name,
  phoneIntl,
  due = 0,
  onPay,
  showDetails = true,
}: {
  customerId: string;
  name: string;
  phoneIntl: string;
  due?: number;
  onPay?: () => void;
  showDetails?: boolean;
}) {
  const { t, locale, meta } = useApp();
  const template = meta?.settings.templates[locale] || t("due.whatsappTemplate", {
    name,
    amount: formatMoney(due, locale).replace("৳ ", ""),
  });
  const message = template
    .replaceAll("{name}", name)
    .replaceAll("{amount}", String(due || 0));
  const wa = whatsappHref(phoneIntl, message);

  return (
    <div className="flex items-center justify-end gap-1.5">
      {phoneIntl && (
        <>
          <a href={telHref(phoneIntl)} title={t("action.call")} className="h-8 w-8 grid place-items-center rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition">
            <Phone className="h-4 w-4" />
          </a>
          <a href={wa} target="_blank" rel="noopener noreferrer" title={t("action.whatsapp")} className="h-8 w-8 grid place-items-center rounded-lg bg-green-50 text-green-700 hover:bg-green-100 transition">
            <MessageCircle className="h-4 w-4" />
          </a>
        </>
      )}
      {onPay && (
        <button onClick={onPay} title={t("action.recordPayment")} className="h-8 w-8 grid place-items-center rounded-lg bg-brand-50 text-brand-700 hover:bg-brand-100 transition">
          <Banknote className="h-4 w-4" />
        </button>
      )}
      {showDetails && (
        <Link href={`/customers/${customerId}`} title={t("action.details")} className="h-8 w-8 grid place-items-center rounded-lg hover:bg-slate-100 text-slate-500 transition">
          <ArrowUpRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
