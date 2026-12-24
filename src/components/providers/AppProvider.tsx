"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { translate, type Locale, type TranslationKey } from "@/lib/i18n/dictionaries";
import type { AuthUser } from "@/lib/auth/guard";

export interface MetaData {
  areas: { _id: string; name: string; nameBn: string; code: string }[];
  packages: { _id: string; name: string; speedLabel: string; monthlyPrice: number }[];
  collectors: { _id: string; name: string }[];
  settings: {
    businessName: string;
    businessPhone: string;
    businessAddress: string;
    graceDays: number;
    receiptPrefix: string;
    templates: { bn: string; en: string };
  };
  suggestedWifiId: string;
  customerCount: number;
  overdueCount: number;
}

interface ToastItem {
  id: number;
  message: string;
  type: "success" | "error";
}

interface AppContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  user: AuthUser | null;
  setUser: (user: AuthUser | null) => void;
  meta: MetaData | null;
  refreshMeta: () => Promise<void>;
  toast: (message: string, type?: "success" | "error") => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const DEFAULT_LOCALE: Locale = "bn";

export function AppProvider({
  children,
  initialUser,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode;
  initialUser: AuthUser | null;
  initialLocale?: Locale;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [meta, setMeta] = useState<MetaData | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>) => translate(locale, key, vars),
    [locale]
  );

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem("netbill_locale", next);
      document.cookie = `netbill_locale=${next};path=/;max-age=31536000;samesite=lax`;
      document.documentElement.lang = next;
      document.documentElement.classList.toggle("font-bengali", next === "bn");
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("netbill_locale");
      if (saved === "bn" || saved === "en") setLocale(saved);
    } catch {
      // ignore
    }
  }, [setLocale]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => dismissToast(id), 3500);
    },
    [dismissToast]
  );

  const refreshMeta = useCallback(async () => {
    try {
      const res = await fetch("/api/meta", { cache: "no-store" });
      if (res.ok) setMeta(await res.json());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (user) void refreshMeta();
  }, [user, refreshMeta]);

  return (
    <AppContext.Provider
      value={{ locale, setLocale, t, user, setUser, meta, refreshMeta, toast, toasts, dismissToast }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
