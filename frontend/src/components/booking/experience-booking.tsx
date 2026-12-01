"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { bookingApi } from "@/lib/booking/api";
import { useBookingCart } from "@/lib/booking/store";
import { formatNPR } from "@/lib/money";
import { ErrorNotice, useBookLocale, useDateFormat, useErrorMessage } from "./booking-ui";
import { BookingQueryProvider } from "./query-provider";

interface Props {
  slug: string;
  pricePaisa: number;
  maxGuests: number;
  /** "YYYY-MM-DD" today in Nepal (from the server, so the client clock doesn't matter). */
  today: string;
  whatsapp: string | null;
}

/** Book an experience on its own page: session + guests → hold → /book details & payment. */
export function ExperienceBooking(props: Props) {
  return (
    <BookingQueryProvider>
      <Panel {...props} />
    </BookingQueryProvider>
  );
}

function Panel({ slug, pricePaisa, maxGuests, today, whatsapp }: Props) {
  const t = useTranslations("book.experienceBook");
  const locale = useBookLocale();
  const date = useDateFormat();
  const errorMessage = useErrorMessage();
  const router = useRouter();
  const cart = useBookingCart();
  const [slotId, setSlotId] = useState("");
  const [guests, setGuests] = useState(2);

  const slots = useQuery({ queryKey: ["slots", slug, today, 14], queryFn: () => bookingApi.slots(slug, today, 14) });
  const open = (slots.data ?? []).filter((s) => s.left > 0);
  const chosen = open.find((s) => s.id === slotId) ?? open[0];
  const max = Math.max(1, Math.min(maxGuests, chosen?.left ?? 1));
  const n = Math.min(guests, max);

  const hold = useMutation({
    mutationFn: () => {
      if (!chosen) throw new Error("no session");
      return bookingApi.hold(
        { experiences: [{ slotId: chosen.id, guests: n }], locale },
        cart.holdKeyFor(`exp|${chosen.id}|${String(n)}`),
      );
    },
    onSuccess: (v) => {
      const previous = cart.activeHold;
      if (previous && previous.ref !== v.ref)
        void bookingApi.cancel(previous.ref, previous.token).catch(() => undefined);
      cart.setActiveHold({ ref: v.ref, token: v.token });
      router.push(`/book?ref=${v.ref}&token=${v.token}`);
    },
  });

  if (slots.isPending) {
    return (
      <div aria-busy="true">
        <p className="sr-only">{t("loading")}</p>
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (open.length === 0) return <ErrorNotice whatsapp={whatsapp}>{t("noSlots")}</ErrorNotice>;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!hold.isPending) hold.mutate();
      }}
    >
      <Field label={t("session")}>
        {(p) => (
          <Select
            id={p.id}
            aria-describedby={p["aria-describedby"]}
            value={chosen?.id ?? ""}
            onValueChange={setSlotId}
            options={open.map((s) => ({
              value: s.id,
              label: `${date.dateTime(s.startsAt)} · ${t("left", { n: s.left })}`,
            }))}
          />
        )}
      </Field>
      <GuestStepper
        label={t("guests")}
        value={n}
        min={1}
        max={max}
        onChange={setGuests}
        incrementLabel={`+ ${t("guests")}`}
        decrementLabel={`− ${t("guests")}`}
      />
      {hold.isError && <ErrorNotice whatsapp={whatsapp}>{errorMessage(hold.error)}</ErrorNotice>}
      <p className="text-cloud-slate text-sm">{t("priceNote", { price: formatNPR(pricePaisa, locale) })}</p>
      <Button type="submit" loading={hold.isPending} disabled={hold.isPending} className="w-fit">
        {t("book")}
      </Button>
    </form>
  );
}
