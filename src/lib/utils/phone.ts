export function normalizeBangladeshPhone(input: string): string | null {
  let digits = String(input || "").replace(/\D/g, "");
  if (digits.startsWith("880") && digits.length === 13) return digits;
  if (digits.startsWith("0") && digits.length === 11) return "88" + digits;
  if (digits.length === 10 && /^[1-9]/.test(digits)) return "880" + digits;
  if (digits.startsWith("+880")) digits = digits.slice(4);
  if (digits.length === 10 && /^[1-9]/.test(digits)) return "880" + digits;
  return null;
}

export function telHref(phoneIntl: string): string {
  return `tel:+${phoneIntl.replace(/\D/g, "")}`;
}

export function formatPhoneDisplay(phoneIntl: string): string {
  const digits = phoneIntl.replace(/\D/g, "");
  const local = digits.startsWith("880") ? "0" + digits.slice(3) : digits;
  if (local.length === 11) return `${local.slice(0, 5)}-${local.slice(5)}`;
  return local;
}

export function whatsappHref(phoneIntl: string, message?: string): string {
  const digits = phoneIntl.replace(/\D/g, "");
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
