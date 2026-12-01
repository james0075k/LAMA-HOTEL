"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarPlus, CircleCheck, Clock, MessageCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { bookingApi, type BookingView } from "@/lib/booking/api";
import { cn } from "@/lib/utils";
import { BookingSummary } from "./booking-summary";
import { ErrorNotice, useBookLocale, useDateFormat, useErrorMessage } from "./booking-ui";
import { BookingQueryProvider } from "./query-provider";

const MAX_CHECKS = 10;

/** .ics with the stay (all-day) and each experience (timed) — works with Google, Apple and Outlook calendars. */
export function calendarFile(v: BookingView, hotel: string): string {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const d = (iso: string) => iso.replace(/-/g, "");
  const dt = (iso: string) =>
    new Date(iso)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const events: string[] = [];
  if (v.stay) {
    events.push(
      [
        "BEGIN:VEVENT",
        `UID:${v.ref}-stay@yolmohotel.com`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${d(v.checkIn)}`,
        `DTEND;VALUE=DATE:${d(v.checkOut)}`,
        `SUMMARY:${hotel} — ${v.stay.roomType.name} (${v.ref})`,
        "LOCATION:Ilam\\, Nepal",
        "END:VEVENT",
      ].join("\r\n"),
    );
  }
  v.experiences.forEach((e, i) => {
    events.push(
      [
        "BEGIN:VEVENT",
        `UID:${v.ref}-exp-${String(i)}@yolmohotel.com`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${dt(e.startsAt)}`,
        `DTEND:${dt(new Date(Date.parse(e.startsAt) + 90 * 60_000).toISOString())}`,
        `SUMMARY:${e.name} — ${hotel} (${v.ref})`,
        "LOCATION:Ilam\\, Nepal",
        "END:VEVENT",
      ].join("\r\n"),
    );
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yolmo Hotel//Booking//EN",
    "CALSCALE:GREGORIAN",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function BookingConfirmation({ whatsapp }: { whatsapp: string | null }) {
  return (
    <BookingQueryProvider>
      <Confirmation whatsapp={whatsapp} />
    </BookingQueryProvider>
  );
}

function Confirmation({ whatsapp }: { whatsapp: string | null }) {
  const t = useTranslations("book.confirmation");
  const te = useTranslations("book.errors");
  const locale = useBookLocale();
  const date = useDateFormat();
  const errorMessage = useErrorMessage();
  const params = useSearchParams();
  const ref = params.get("ref") ?? "";
  const token = params.get("token") ?? "";
  const result = params.get("result");
  const polls = useRef(0);
  const [exhausted, setExhausted] = useState(false);

  const q = useQuery({
    queryKey: ["booking", ref, token, locale, "confirmation"],
    // While a payment is pending, each poll asks the gateway again (server-side) — the URL's "result" is only a hint.
    queryFn: () => {
      const first = polls.current === 0;
      polls.current += 1;
      if (polls.current >= MAX_CHECKS) setExhausted(true);
      return first ? bookingApi.get(ref, token, locale) : bookingApi.recheck(ref, token);
    },
    refetchInterval: (query) =>
      query.state.data?.status === "PENDING_PAYMENT" && result !== "failed" && !exhausted ? 3000 : false,
    enabled: ref !== "" && token !== "",
  });

  const v = q.data;
  if (q.isPending) return <Skeleton className="h-96" />;
  if (q.isError || !v) return <ErrorNotice whatsapp={whatsapp}>{errorMessage(q.error)}</ErrorNotice>;

  const retryHref = `/book?ref=${v.ref}&token=${v.token}`;
  const manageHref = `/my-booking/${v.ref}?token=${v.token}`;
  const stayDates = v.stay
    ? `${date.day(v.checkIn)} – ${date.day(v.checkOut)}`
    : v.experiences[0]
      ? date.day(v.experiences[0].startsAt)
      : "";

  let heading: { title: string; intro: string; tone: "ok" | "wait" | "bad" };
  if (v.status === "CONFIRMED")
    heading = { title: t("confirmedTitle"), intro: t("confirmedIntro", { email: v.guest?.email ?? "" }), tone: "ok" };
  else if (v.status === "NEEDS_ATTENTION")
    heading = { title: t("attentionTitle"), intro: t("attentionIntro"), tone: "wait" };
  else if (v.status === "EXPIRED" || v.status === "CANCELLED")
    heading = { title: t("expiredTitle"), intro: t("expiredIntro"), tone: "bad" };
  else if (result === "failed") heading = { title: t("failedTitle"), intro: t("failedIntro"), tone: "bad" };
  else heading = { title: t("pendingTitle"), intro: exhausted ? t("pendingStill") : t("pendingIntro"), tone: "wait" };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-labelledby="result-title" aria-live="polite" className="flex flex-col gap-5">
        <div className="flex items-start gap-3">
          {heading.tone === "ok" ? (
            <CircleCheck aria-hidden className="text-terrace mt-1 size-7 shrink-0" strokeWidth={1.5} />
          ) : (
            <Clock
              aria-hidden
              className={cn("mt-1 size-7 shrink-0", heading.tone === "bad" ? "text-rhododendron" : "text-cloud-slate")}
              strokeWidth={1.5}
            />
          )}
          <div className="flex flex-col gap-2">
            <h2 id="result-title" className="text-h3">
              {heading.title}
            </h2>
            <p className="measure">{heading.intro}</p>
          </div>
        </div>

        <p className="rounded-card bg-wash flex flex-col gap-1 p-5">
          <span className="text-cloud-slate text-sm">{t("reference")}</span>
          <span className="text-tea-shade font-mono text-2xl tracking-wider">{v.ref}</span>
        </p>

        <div className="flex flex-wrap gap-3">
          {v.status === "CONFIRMED" && (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  download(`yolmo-${v.ref}.ics`, calendarFile(v, "Yolmo Hotel"));
                }}
              >
                <CalendarPlus aria-hidden className="size-4" strokeWidth={1.5} />
                {t("addToCalendar")}
              </Button>
              {/* The share text has no link: the manage link is private to the guest. */}
              <a
                className={buttonVariants({ variant: "secondary" })}
                href={`https://wa.me/?text=${encodeURIComponent(t("shareText", { dates: stayDates }))}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle aria-hidden className="size-4" strokeWidth={1.5} />
                {t("share")}
              </a>
            </>
          )}
          {v.status === "PENDING_PAYMENT" && result === "failed" && (
            <Link href={retryHref} className={buttonVariants({ variant: "primary" })}>
              {t("retry")}
            </Link>
          )}
          {v.status === "HOLD" && (
            <Link href={retryHref} className={buttonVariants({ variant: "primary" })}>
              {t("retry")}
            </Link>
          )}
          {v.status === "PENDING_PAYMENT" && result !== "failed" && exhausted && (
            <Button
              variant="secondary"
              onClick={() => {
                polls.current = 1;
                setExhausted(false);
                void q.refetch();
              }}
            >
              {t("checkAgain")}
            </Button>
          )}
          {(v.status === "CONFIRMED" || v.status === "NEEDS_ATTENTION") && (
            <Link href={manageHref} className={buttonVariants({ variant: "ghost" })}>
              {t("manage")}
            </Link>
          )}
        </div>
        {heading.tone !== "ok" && whatsapp && (
          <a
            href={whatsapp}
            className="text-tea-shade inline-flex min-h-11 w-fit items-center gap-2 underline-offset-4 hover:underline"
          >
            <MessageCircle aria-hidden className="size-4" strokeWidth={1.5} />
            {te("whatsapp")}
          </a>
        )}
      </section>
      <BookingSummary v={v} />
    </div>
  );
}
