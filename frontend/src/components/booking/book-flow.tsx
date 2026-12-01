"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import { bookQuery, parseBook, stepOf, type BookState, type BookStep } from "@/lib/booking/url";
import { cn } from "@/lib/utils";
import { BookingBar } from "./booking-bar";
import { useDateFormat } from "./booking-ui";
import { BookingQueryProvider } from "./query-provider";
import { StepDetails } from "./step-details";
import { StepExtras } from "./step-extras";
import { StepRooms } from "./step-rooms";

const STEPS: BookStep[] = ["search", "rooms", "extras", "details"];

function StepsNav({ step }: { step: BookStep }) {
  const t = useTranslations("book");
  const current = STEPS.indexOf(step);
  return (
    <nav aria-label={t("stepsLabel")}>
      <ol className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {STEPS.map((s, i) => (
          <li
            key={s}
            aria-current={i === current ? "step" : undefined}
            className={cn(
              "flex items-center gap-2",
              i === current ? "text-tea-shade font-medium" : i < current ? "text-terrace" : "text-cloud-slate",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "inline-flex size-6 items-center justify-center rounded-full border text-xs",
                i === current ? "bg-tea-shade text-mist border-tea-shade" : "border-hairline-strong",
              )}
            >
              {i + 1}
            </span>
            {t(`steps.${s}`)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** The whole /book flow. State is the URL (see lib/booking/url.ts); server data comes from TanStack Query. */
export function BookFlow({ whatsapp }: { whatsapp: string | null }) {
  return (
    <BookingQueryProvider>
      <Flow whatsapp={whatsapp} />
    </BookingQueryProvider>
  );
}

function Flow({ whatsapp }: { whatsapp: string | null }) {
  const t = useTranslations("book");
  const b = useTranslations("booking");
  const router = useRouter();
  const params = useSearchParams();
  const state = parseBook(new URLSearchParams(params.toString()));
  const step = stepOf(state);
  const date = useDateFormat();

  const go = useCallback(
    (next: Partial<BookState>, opts?: { replace?: boolean }) => {
      const href = `/book?${bookQuery(next)}`;
      if (opts?.replace) router.replace(href, { scroll: false });
      else router.push(href);
    },
    [router],
  );

  return (
    <div className="flex flex-col gap-8">
      <StepsNav step={step} />

      {step === "search" && (
        <section aria-labelledby="search-title" className="flex flex-col gap-4">
          <h2 id="search-title" className="text-h3">
            {t("searchTitle")}
          </h2>
          <BookingBar />
        </section>
      )}

      {state.checkIn && state.checkOut && step !== "search" && step !== "details" && (
        <details className="rounded-card border-hairline bg-surface group border">
          <summary className="flex min-h-12 cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-3">
            <span className="text-tea-shade">
              {date.day(state.checkIn)} – {date.day(state.checkOut)} ·{" "}
              {b("guestsSummary", { adults: state.adults, children: state.children })}
            </span>
            <span className="text-terrace text-sm underline-offset-4 group-open:hidden hover:underline">
              {t("changeSearch")}
            </span>
          </summary>
          <div className="border-hairline border-t p-4">
            <BookingBar
              initial={{
                checkIn: state.checkIn,
                checkOut: state.checkOut,
                adults: state.adults,
                children: state.children,
              }}
            />
          </div>
        </details>
      )}

      {step === "rooms" && state.checkIn && state.checkOut && (
        <StepRooms state={{ ...state, checkIn: state.checkIn, checkOut: state.checkOut }} go={go} whatsapp={whatsapp} />
      )}

      {step === "extras" && state.checkIn && state.checkOut && state.room && state.plan && (
        <StepExtras
          state={{ ...state, checkIn: state.checkIn, checkOut: state.checkOut, room: state.room, plan: state.plan }}
          go={go}
          whatsapp={whatsapp}
        />
      )}

      {step === "details" && state.ref && state.token && (
        <StepDetails
          bookingRef={state.ref}
          token={state.token}
          whatsapp={whatsapp}
          onSearchAgain={() => {
            go({ ...state, ref: null, token: null, room: null, plan: null, extras: [] });
          }}
        />
      )}
    </div>
  );
}
