"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { ArrowRightIcon } from "@/components/icons/animated";
import { Button } from "@/components/ui/button";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { fieldControlClasses } from "@/components/ui/input";
import { useHoverActive } from "@/hooks/use-hover-active";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const iso = (d: Date) =>
  `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Search query for the booking flow (Phase 5 reads the same params — shareable links). */
export function bookingSearch(range: DateRange | undefined, adults: number, children: number): string {
  const q = new URLSearchParams();
  if (range?.from) q.set("checkIn", iso(range.from));
  if (range?.to) q.set("checkOut", iso(range.to));
  q.set("adults", String(adults));
  if (children > 0) q.set("children", String(children));
  return q.toString();
}

const fromIso = (iso: string) => {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Dates + guests → /book. Glass when it sits on the hero photo, solid elsewhere. `initial` prefills "change search". */
export function BookingBar({
  onPhoto = false,
  initial,
  className,
}: {
  onPhoto?: boolean;
  initial?: { checkIn: string; checkOut: string; adults: number; children: number };
  className?: string;
}) {
  const t = useTranslations("booking");
  const ui = useTranslations("ui");
  const router = useRouter();
  const [range, setRange] = useState<DateRange | undefined>(
    initial ? { from: fromIso(initial.checkIn), to: fromIso(initial.checkOut) } : undefined,
  );
  const [adults, setAdults] = useState(initial?.adults ?? 2);
  const [children, setChildren] = useState(initial?.children ?? 0);
  const [error, setError] = useState<string | null>(null);
  const cta = useHoverActive();

  const submit = () => {
    if (!range?.from || !range.to) {
      setError(t("needDates"));
      return;
    }
    setError(null);
    router.push(`/book?${bookingSearch(range, adults, children)}`);
  };

  return (
    <form
      aria-label={t("label")}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className={cn(
        "rounded-glass grid gap-3 p-3 md:grid-cols-[1.4fr_1fr_auto] md:items-end md:p-4",
        onPhoto
          ? "glass [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]"
          : "border-hairline bg-surface border",
        className,
      )}
    >
      <div className="flex flex-col gap-1.5">
        <span id="bb-dates" className={cn("text-sm font-medium", onPhoto ? "text-on-photo" : "text-tea-shade")}>
          {t("dates")}
        </span>
        <DateRangePicker
          aria-describedby={error ? "bb-error" : undefined}
          value={range}
          onChange={(r) => {
            setRange(r);
            if (r?.from && r.to) setError(null);
          }}
          labels={{
            placeholder: ui("dates.placeholder"),
            nights: (n) => ui("dates.nights", { n }),
            showBs: ui("dates.showBs"),
            previousMonth: ui("dates.previousMonth"),
            nextMonth: ui("dates.nextMonth"),
            done: ui("dates.done"),
          }}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={cn("text-sm font-medium", onPhoto ? "text-on-photo" : "text-tea-shade")}>{t("guests")}</span>
        <PopoverPrimitive.Root>
          <PopoverPrimitive.Trigger className={cn(fieldControlClasses, "flex items-center gap-3 text-start")}>
            <Users aria-hidden className="text-terrace size-5" strokeWidth={1.5} />
            {t("guestsSummary", { adults, children })}
          </PopoverPrimitive.Trigger>
          <PopoverPrimitive.Portal>
            <PopoverPrimitive.Content
              align="start"
              sideOffset={8}
              className="rounded-card border-hairline bg-surface shadow-float z-50 flex w-80 flex-col gap-5 border p-5"
            >
              <GuestStepper
                label={ui("guests.adults")}
                hint={ui("guests.adultsHint")}
                value={adults}
                min={1}
                max={8}
                onChange={setAdults}
                incrementLabel={ui("guests.addAdult")}
                decrementLabel={ui("guests.removeAdult")}
              />
              <GuestStepper
                label={ui("guests.children")}
                hint={ui("guests.childrenHint")}
                value={children}
                max={6}
                onChange={setChildren}
                incrementLabel={ui("guests.addChild")}
                decrementLabel={ui("guests.removeChild")}
              />
            </PopoverPrimitive.Content>
          </PopoverPrimitive.Portal>
        </PopoverPrimitive.Root>
      </div>

      <Button type="submit" size="md" className="h-12" {...cta.bind}>
        {t("submit")}
        <ArrowRightIcon active={cta.active} size={16} />
      </Button>

      {error && (
        <p
          id="bb-error"
          role="alert"
          className={cn("text-sm md:col-span-3", onPhoto ? "text-on-photo" : "text-rhododendron")}
        >
          {error}
        </p>
      )}
    </form>
  );
}
