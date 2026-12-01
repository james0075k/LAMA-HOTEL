"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Coffee } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { bookingApi, type RoomOffer } from "@/lib/booking/api";
import type { BookState } from "@/lib/booking/url";
import { formatNPR } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ErrorNotice, useBookLocale, useDateFormat, useErrorMessage } from "./booking-ui";

/** Step 2: free rooms for the dates, every rate priced by the server. */
export function StepRooms({
  state,
  go,
  whatsapp,
}: {
  state: BookState & { checkIn: string; checkOut: string };
  go: (next: Partial<BookState>, opts?: { replace?: boolean }) => void;
  whatsapp: string | null;
}) {
  const t = useTranslations("book.rooms");
  const tb = useTranslations("book");
  const ui = useTranslations("ui");
  const locale = useBookLocale();
  const date = useDateFormat();
  const errorMessage = useErrorMessage();
  const [promoInput, setPromoInput] = useState(state.promo ?? "");

  const q = useQuery({
    queryKey: [
      "availability",
      state.checkIn,
      state.checkOut,
      state.adults,
      state.children,
      state.rooms,
      state.promo,
      locale,
    ],
    queryFn: () =>
      bookingApi.availability({
        checkIn: state.checkIn,
        checkOut: state.checkOut,
        adults: state.adults,
        children: state.children,
        rooms: state.rooms,
        ...(state.promo ? { promo: state.promo } : {}),
        locale,
      }),
  });

  const bookable = (o: RoomOffer) => o.fits && o.roomsLeft >= state.rooms;
  const offers = [...(q.data?.offers ?? [])].sort((a, b) => Number(bookable(b)) - Number(bookable(a)));

  return (
    <section aria-labelledby="rooms-title" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="rooms-title" className="text-h3">
          {t("title")}
        </h2>
        <GuestStepper
          className="w-64"
          label={tb("roomsCount")}
          value={state.rooms}
          min={1}
          max={4}
          onChange={(rooms) => {
            go({ ...state, rooms }, { replace: true });
          }}
          incrementLabel={`+ ${tb("roomsCount")}`}
          decrementLabel={`− ${tb("roomsCount")}`}
        />
      </div>

      {q.isPending && (
        <div aria-busy="true" className="flex flex-col gap-4">
          <p className="sr-only">{t("loading")}</p>
          <Skeleton className="h-56" />
          <Skeleton className="h-56" />
        </div>
      )}

      {q.isError && (
        <ErrorNotice
          whatsapp={whatsapp}
          action={
            <Button variant="secondary" size="sm" onClick={() => void q.refetch()}>
              {ui("retry")}
            </Button>
          }
        >
          {errorMessage(q.error)}
        </ErrorNotice>
      )}

      {q.data && offers.every((o) => !bookable(o)) && <ErrorNotice whatsapp={whatsapp}>{t("none")}</ErrorNotice>}

      {q.data && (
        <ul className="flex flex-col gap-5">
          {offers.map((o) => (
            <li key={o.roomType.slug}>
              <article
                aria-labelledby={`room-${o.roomType.slug}`}
                className={cn(
                  "rounded-card border-hairline bg-surface border p-5 sm:p-6",
                  !bookable(o) && "opacity-80",
                )}
              >
                <header className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 id={`room-${o.roomType.slug}`} className="text-h4">
                    <Link href={`/rooms/${o.roomType.slug}`} className="hover:text-terrace">
                      {o.roomType.name}
                    </Link>
                  </h3>
                  <Badge tone={o.roomsLeft > 0 && o.roomsLeft <= 2 ? "gold" : "neutral"}>
                    {t("left", { n: o.roomsLeft })}
                  </Badge>
                </header>
                {!o.fits && <p className="text-cloud-slate mt-2 text-sm">{t("noFit", { rooms: state.rooms })}</p>}
                <ul className="mt-4 flex flex-col gap-3">
                  {o.plans.map((p) => {
                    const disabled = !bookable(o) || p.unavailableReason !== null;
                    return (
                      <li
                        key={p.code}
                        className="border-hairline flex flex-col gap-3 rounded-[var(--radius-input)] border p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex flex-col gap-1.5">
                          <p className="text-tea-shade font-medium">{p.name}</p>
                          <p className="text-cloud-slate flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            <span className="inline-flex items-center gap-1.5">
                              <Coffee aria-hidden className="size-4" strokeWidth={1.5} />
                              {p.breakfastIncluded ? t("breakfast") : t("roomOnly")}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Check aria-hidden className="size-4" strokeWidth={1.5} />
                              {p.freeCancellationUntil
                                ? t("freeCancel", { date: date.full(p.freeCancellationUntil) })
                                : t("nonRefundable")}
                            </span>
                          </p>
                          {p.unavailableReason && <p className="text-rhododendron text-sm">{p.unavailableReason}</p>}
                        </div>
                        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-1">
                          <p className="text-right">
                            <span className="text-tea-shade text-lead block font-medium tabular-nums">
                              {formatNPR(p.price.totalPaisa, locale)}
                            </span>
                            <span className="text-cloud-slate block text-xs">
                              {tb("nights", { n: q.data.nights })} · {t("taxesIncluded")}
                            </span>
                          </p>
                          <Button
                            size="sm"
                            disabled={disabled}
                            aria-describedby={`room-${o.roomType.slug}`}
                            onClick={() => {
                              go({ ...state, room: o.roomType.slug, plan: p.code, extras: [] });
                            }}
                          >
                            {t("select")}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </article>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const code = promoInput.trim().toUpperCase();
          go({ ...state, promo: code || null }, { replace: true });
        }}
      >
        <Field
          label={t("promoLabel")}
          className="w-56"
          error={q.data?.promo && !q.data.promo.valid ? q.data.promo.message : undefined}
          hint={q.data?.promo?.valid ? q.data.promo.message : undefined}
        >
          {(p) => (
            <Input
              {...p}
              value={promoInput}
              onChange={(e) => {
                setPromoInput(e.target.value);
              }}
              autoComplete="off"
              maxLength={40}
            />
          )}
        </Field>
        <Button type="submit" variant="secondary" size="md">
          {t("promoApply")}
        </Button>
        {state.promo && (
          <Button
            type="button"
            variant="ghost"
            size="md"
            onClick={() => {
              setPromoInput("");
              go({ ...state, promo: null }, { replace: true });
            }}
          >
            {t("promoRemove")}
          </Button>
        )}
      </form>
    </section>
  );
}
