"use client";

import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { bookingApi, BookingApiError } from "@/lib/booking/api";
import { useBookingCart } from "@/lib/booking/store";
import { nightsOf, selectionSignature, type BookState } from "@/lib/booking/url";
import { formatNPR } from "@/lib/money";
import { ErrorNotice, useBookLocale, useDateFormat, useErrorMessage } from "./booking-ui";

type Stay = BookState & { checkIn: string; checkOut: string; room: string; plan: string };

/** Step 3: experiences during the stay (optional), then the hold is placed and the countdown starts. */
export function StepExtras({
  state,
  go,
  whatsapp,
}: {
  state: Stay;
  go: (next: Partial<BookState>, opts?: { replace?: boolean }) => void;
  whatsapp: string | null;
}) {
  const t = useTranslations("book.extras");
  const locale = useBookLocale();
  const date = useDateFormat();
  const errorMessage = useErrorMessage();
  const cart = useBookingCart();
  const [draft, setDraft] = useState<Record<string, { slotId: string; guests: number }>>({});

  const experiences = useQuery({ queryKey: ["experiences", locale], queryFn: () => bookingApi.experiences(locale) });
  const days = nightsOf(state.checkIn, state.checkOut) + 1;
  const slotQueries = useQueries({
    queries: (experiences.data?.data ?? []).map((e) => ({
      queryKey: ["slots", e.slug, state.checkIn, days],
      queryFn: () => bookingApi.slots(e.slug, state.checkIn, days),
    })),
  });

  const chosen = new Map(state.extras.map((x) => [x.slotId, x.guests]));
  const setExtras = (extras: BookState["extras"]) => {
    go({ ...state, extras }, { replace: true });
  };

  const hold = useMutation({
    mutationFn: async () => {
      const key = cart.holdKeyFor(selectionSignature(state));
      return bookingApi.hold(
        {
          stay: {
            checkIn: state.checkIn,
            checkOut: state.checkOut,
            adults: state.adults,
            children: state.children,
            rooms: state.rooms,
            roomType: state.room,
            ratePlan: state.plan,
          },
          experiences: state.extras,
          ...(state.promo ? { promo: state.promo } : {}),
          locale,
        },
        key,
      );
    },
    onSuccess: (v) => {
      // Changing the selection replaces the hold: give the old one back so the room isn't blocked for 15 minutes.
      const previous = cart.activeHold;
      if (previous && previous.ref !== v.ref)
        void bookingApi.cancel(previous.ref, previous.token).catch(() => undefined);
      cart.setActiveHold({ ref: v.ref, token: v.token });
      go({ ...state, ref: v.ref, token: v.token });
    },
  });

  const holdError = hold.error instanceof BookingApiError ? hold.error.failure : null;
  const list = (experiences.data?.data ?? []).flatMap((e, i) => {
    const slots = (slotQueries[i]?.data ?? []).filter((s) => s.startsAt.slice(0, 10) <= state.checkOut);
    return slots.length > 0 || state.extras.some((x) => slots.some((s) => s.id === x.slotId)) ? [{ e, slots }] : [];
  });
  const loading = experiences.isPending || slotQueries.some((q) => q.isPending);

  return (
    <section aria-labelledby="extras-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 id="extras-title" className="text-h3">
          {t("title")}
        </h2>
        <p className="text-cloud-slate measure">{t("intro")}</p>
      </div>

      {loading && <Skeleton className="h-40" />}
      {!loading && list.length === 0 && <p className="text-cloud-slate">{t("none")}</p>}

      <ul className="flex flex-col gap-4">
        {list.map(({ e, slots }) => {
          const picked = slots.find((s) => chosen.has(s.id));
          const local = draft[e.slug] ?? {
            slotId: picked?.id ?? slots.find((s) => s.left > 0)?.id ?? "",
            guests: picked ? (chosen.get(picked.id) ?? 1) : Math.min(state.adults, e.maxGuests),
          };
          const slot = slots.find((s) => s.id === local.slotId);
          const maxGuests = Math.max(
            1,
            Math.min(
              e.maxGuests,
              (slot?.left ?? 0) + (picked?.id === slot?.id ? (chosen.get(slot?.id ?? "") ?? 0) : 0),
            ),
          );
          return (
            <li key={e.slug} className="rounded-card border-hairline bg-surface border p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-h4">{e.name}</h3>
                <p className="text-cloud-slate text-sm">{t("perPerson", { price: formatNPR(e.pricePaisa, locale) })}</p>
              </div>
              <div className="mt-4 grid items-end gap-4 sm:grid-cols-[1fr_auto_auto]">
                <Select
                  aria-label={`${e.name}: ${date.day(state.checkIn)}`}
                  value={local.slotId}
                  onValueChange={(slotId) => {
                    setDraft({ ...draft, [e.slug]: { ...local, slotId } });
                  }}
                  options={slots.map((s) => ({
                    value: s.id,
                    label: `${date.dateTime(s.startsAt)} · ${s.left > 0 ? t("left", { n: s.left }) : t("full")}`,
                  }))}
                />
                <GuestStepper
                  className="w-56"
                  label={t("guests")}
                  value={Math.min(local.guests, maxGuests)}
                  min={1}
                  max={maxGuests}
                  onChange={(guests) => {
                    setDraft({ ...draft, [e.slug]: { ...local, guests } });
                  }}
                  incrementLabel={t("addGuest")}
                  decrementLabel={t("removeGuest")}
                />
                {picked ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setExtras(state.extras.filter((x) => x.slotId !== picked.id));
                    }}
                  >
                    {t("remove")}
                    <span className="sr-only"> {e.name}</span>
                  </Button>
                ) : (
                  <Button
                    variant="solid"
                    size="sm"
                    disabled={!slot || slot.left === 0}
                    onClick={() => {
                      if (!slot) return;
                      setExtras([
                        ...state.extras.filter((x) => !slots.some((s) => s.id === x.slotId)),
                        { slotId: slot.id, guests: Math.min(local.guests, maxGuests) },
                      ]);
                    }}
                  >
                    {t("add")}
                    <span className="sr-only"> {e.name}</span>
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {holdError && (
        <ErrorNotice
          whatsapp={whatsapp}
          action={
            holdError.code === "ROOM_UNAVAILABLE" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  go({ ...state, room: null, plan: null, extras: [] });
                }}
              >
                {t("otherRoom")}
              </Button>
            ) : undefined
          }
        >
          {errorMessage(hold.error)}
        </ErrorNotice>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <Button
          size="lg"
          loading={hold.isPending}
          disabled={hold.isPending}
          onClick={() => {
            hold.mutate();
          }}
        >
          {hold.isPending
            ? t("holding")
            : state.extras.length > 0
              ? t("continueWith", { n: state.extras.length })
              : t("continue")}
        </Button>
      </div>
    </section>
  );
}
