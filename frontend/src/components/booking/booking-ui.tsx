"use client";

import { CircleAlert, MessageCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { BookingApiError, type PriceBreakdown } from "@/lib/booking/api";
import { formatNPR } from "@/lib/money";
import { cn } from "@/lib/utils";

/* Small shared pieces of the booking flow. */

export const useBookLocale = (): "en" | "ne" => (useLocale() === "ne" ? "ne" : "en");

/** Error codes the API returns that have their own guest-facing message. */
const KNOWN = new Set([
  "ROOM_UNAVAILABLE",
  "SLOT_FULL",
  "HOLD_EXPIRED",
  "PROMO_INVALID",
  "PAYMENT_UNAVAILABLE",
  "NOT_CANCELLABLE",
  "RATE_LIMITED",
  "NETWORK",
]);

/** The message to show for a failed call: the API's own (specific) message in English, a translated one in Nepali. */
export function useErrorMessage() {
  const t = useTranslations("book.errors");
  const locale = useBookLocale();
  return (error: unknown): string => {
    if (!(error instanceof BookingApiError)) return t("generic");
    const { code, message } = error.failure;
    if (locale === "en" && message && code !== "INTERNAL") return message;
    return KNOWN.has(code) ? t(code as "NETWORK") : t("generic");
  };
}

/** A problem the guest can act on, always with WhatsApp as the human fallback (content voice). */
export function ErrorNotice({
  children,
  whatsapp,
  action,
  className,
}: {
  children: ReactNode;
  whatsapp: string | null;
  action?: ReactNode;
  className?: string;
}) {
  const t = useTranslations("book.errors");
  return (
    <div
      role="alert"
      className={cn("rounded-card border-rhododendron/40 bg-surface flex flex-col gap-3 border p-5", className)}
    >
      <p className="text-ink flex items-start gap-2">
        <CircleAlert aria-hidden className="text-rhododendron mt-0.5 size-5 shrink-0" strokeWidth={1.5} />
        <span>{children}</span>
      </p>
      <div className="flex flex-wrap items-center gap-4 ps-7">
        {action}
        {whatsapp && (
          <a
            href={whatsapp}
            className="text-tea-shade inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline"
          >
            <MessageCircle aria-hidden className="size-4" strokeWidth={1.5} />
            {t("whatsapp")}
          </a>
        )}
      </div>
    </div>
  );
}

/** "12:43" until the hold ends; announces only at whole minutes (not every second) for screen readers. */
export function HoldCountdown({ expiresAt, onExpire }: { expiresAt: string; onExpire?: () => void }) {
  const t = useTranslations("book.details");
  const [now, setNow] = useState(() => Date.now());
  const end = Date.parse(expiresAt);
  const left = Math.max(0, end - now);
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(id);
    };
  }, []);
  useEffect(() => {
    if (left === 0) onExpire?.();
  }, [left, onExpire]);
  const m = Math.floor(left / 60_000);
  const s = Math.floor((left % 60_000) / 1000);
  const time = `${String(m)}:${String(s).padStart(2, "0")}`;
  return (
    <p className={cn("rounded-card flex items-center gap-3 p-4 text-sm", m < 3 ? "bg-first-flush/25" : "bg-wash")}>
      <span aria-hidden className="text-tea-shade font-mono text-lg tabular-nums">
        {time}
      </span>
      <span aria-hidden>{t("holdLeft", { time })}</span>
      <span className="sr-only" aria-live="polite">
        {t("holdLeft", { time: `${String(m + (s > 0 ? 1 : 0))} min` })}
      </span>
    </p>
  );
}

const pct = (label: string) => /(\d+(?:\.\d+)?)\s*%/.exec(label)?.[0] ?? "";

/** Server-computed price lines, translated by kind. The client never computes what it charges. */
export function PriceLines({
  price,
  rooms,
  nights,
  className,
}: {
  price: PriceBreakdown;
  rooms: number;
  nights: number;
  className?: string;
}) {
  const t = useTranslations("book.summary");
  const locale = useBookLocale();
  const label = (l: PriceBreakdown["lines"][number]) => {
    switch (l.kind) {
      case "rooms":
        return t("lines.rooms", { rooms, nights });
      case "serviceCharge":
        return t("lines.serviceCharge", { pct: pct(l.label) });
      case "vat":
        return t("lines.vat", { pct: pct(l.label) });
      case "promo":
      case "voucher":
      case "extraGuests":
        return t(`lines.${l.kind}`);
      case "addOn":
        return l.label;
    }
  };
  return (
    <dl className={cn("flex flex-col gap-2 text-sm", className)}>
      {price.lines.map((l, i) => (
        <div key={`${l.kind}-${String(i)}`} className="flex items-baseline justify-between gap-4">
          <dt className="text-cloud-slate">{label(l)}</dt>
          <dd className={cn("tabular-nums", l.amountPaisa < 0 && "text-terrace")}>
            {l.amountPaisa < 0 ? "− " : ""}
            {formatNPR(Math.abs(l.amountPaisa), locale)}
          </dd>
        </div>
      ))}
      <div className="border-hairline mt-1 flex items-baseline justify-between gap-4 border-t pt-3">
        <dt className="text-tea-shade font-medium">{t("total")}</dt>
        <dd className="text-tea-shade text-lead font-medium tabular-nums">{formatNPR(price.totalPaisa, locale)}</dd>
      </div>
    </dl>
  );
}

/** "Fri 10 Apr" — client-only formatting (these views render after a fetch, so no hydration risk). */
export function useDateFormat() {
  const locale = useBookLocale();
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", { timeZone: "Asia/Kathmandu", ...opts }).format(
      new Date(iso.length === 10 ? `${iso}T12:00:00+05:45` : iso),
    );
  return {
    day: (iso: string) => fmt(iso, { weekday: "short", day: "numeric", month: "short" }),
    full: (iso: string) => fmt(iso, { weekday: "short", day: "numeric", month: "long", year: "numeric" }),
    dateTime: (iso: string) =>
      fmt(iso, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
    time: (iso: string) => fmt(iso, { hour: "2-digit", minute: "2-digit" }),
  };
}
