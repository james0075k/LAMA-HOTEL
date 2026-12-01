/** Contact links built from settings. Empty or [[TODO]] values produce no link (never a broken one). */

const digits = (v: string) => v.replace(/[^\d+]/g, "");
const usable = (v: string | null | undefined): v is string => Boolean(v?.trim() && !v.includes("[[TODO"));

/** wa.me wants the number without "+" or spaces. */
export function whatsappHref(number: string | null | undefined, text?: string): string | null {
  if (!usable(number)) return null;
  const n = digits(number).replace(/^\+/, "");
  if (n.length < 7) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function viberHref(number: string | null | undefined): string | null {
  if (!usable(number)) return null;
  const n = digits(number);
  return n.replace(/^\+/, "").length < 7
    ? null
    : `viber://chat?number=${encodeURIComponent(n.startsWith("+") ? n : `+${n}`)}`;
}

export function telHref(number: string | null | undefined): string | null {
  if (!usable(number)) return null;
  const n = digits(number);
  return n.replace(/^\+/, "").length < 7 ? null : `tel:${n}`;
}

export function mailtoHref(email: string | null | undefined): string | null {
  return usable(email) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? `mailto:${email}` : null;
}
