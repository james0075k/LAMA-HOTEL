"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale } from "next-intl";
import { createContext, useContext, useEffect, useState } from "react";
import { DayPicker, type DateRange, type DayButtonProps } from "react-day-picker";
import { CalendarIcon } from "@/components/icons/animated";
import { useHoverActive } from "@/hooks/use-hover-active";
import { bsDay, bsMonthYear, nightsBetween } from "@/lib/nepali-date";
import { cn } from "@/lib/utils";
import { Chip } from "./chip";
import { fieldControlClasses } from "./input";

export interface DateRangeLabels {
  placeholder: string;
  /** e.g. (n) => "2 nights" */
  nights: (n: number) => string;
  showBs: string;
  previousMonth: string;
  nextMonth: string;
  done: string;
}

interface DateRangePickerProps {
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  labels: DateRangeLabels;
  /** Extra unavailable dates (e.g. closed). Past dates are always disabled. */
  disabled?: Date[];
  id?: string;
  "aria-describedby"?: string | undefined;
  className?: string;
}

const BsContext = createContext<{ show: boolean; locale: "en" | "ne" }>({ show: false, locale: "en" });

/** Day cell: AD number, plus the BS day underneath when the toggle is on. Stable identity (focus is kept). */
function BsDayButton({ day, modifiers: _modifiers, children, ...rest }: DayButtonProps) {
  const { show, locale } = useContext(BsContext);
  return (
    <button {...rest}>
      <span className="flex flex-col items-center leading-none">
        <span>{children}</span>
        {show && (
          <span className="text-[0.625rem] leading-none opacity-70" aria-hidden>
            {bsDay(day.date, locale)}
          </span>
        )}
      </span>
    </button>
  );
}

function useIsWide(): boolean {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 768px)");
    const update = () => {
      setWide(mql.matches);
    };
    update();
    mql.addEventListener("change", update);
    return () => {
      mql.removeEventListener("change", update);
    };
  }, []);
  return wide;
}

/**
 * Check-in / check-out picker. One month on phones, two on wider screens.
 * "Nepali dates (BS)" toggle shows the Bikram Sambat day under each AD date — many Nepali guests plan in BS.
 */
export function DateRangePicker({
  value,
  onChange,
  labels,
  disabled = [],
  id,
  "aria-describedby": describedBy,
  className,
}: DateRangePickerProps) {
  const locale = useLocale() === "ne" ? "ne" : "en";
  const [open, setOpen] = useState(false);
  const [showBs, setShowBs] = useState(locale === "ne");
  const wide = useIsWide();
  const { active, bind } = useHoverActive();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const fmt = new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", { day: "numeric", month: "short" });
  const nights = value?.from && value.to ? nightsBetween(value.from, value.to) : 0;
  const summary =
    value?.from && value.to
      ? `${fmt.format(value.from)} – ${fmt.format(value.to)} · ${labels.nights(nights)}`
      : value?.from
        ? `${fmt.format(value.from)} – …`
        : labels.placeholder;

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger
        id={id}
        aria-describedby={describedBy}
        className={cn(fieldControlClasses, "flex items-center gap-3 text-start", className)}
        {...bind}
      >
        <CalendarIcon active={active} className="text-terrace" />
        <span className={cn("truncate", !value?.from && "text-cloud-slate")}>{summary}</span>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="rounded-card border-hairline bg-surface shadow-float z-50 border p-4 data-[state=open]:animate-[mist-in_var(--duration-menu)_var(--ease-mist)]"
          data-lenis-prevent
        >
          <BsContext.Provider value={{ show: showBs, locale }}>
            <DayPicker
              mode="range"
              selected={value}
              onSelect={onChange}
              numberOfMonths={wide ? 2 : 1}
              disabled={[{ before: today }, ...disabled]}
              excludeDisabled
              min={1}
              weekStartsOn={0}
              labels={{
                labelPrevious: () => labels.previousMonth,
                labelNext: () => labels.nextMonth,
              }}
              formatters={
                showBs
                  ? {
                      formatCaption: (month) =>
                        `${new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", { month: "long", year: "numeric" }).format(month)} · ${bsMonthYear(month, locale)}`,
                    }
                  : {}
              }
              components={{
                DayButton: BsDayButton,
                Chevron: ({ orientation }) =>
                  orientation === "left" ? (
                    <ChevronLeft aria-hidden className="size-5" strokeWidth={1.5} />
                  ) : (
                    <ChevronRight aria-hidden className="size-5" strokeWidth={1.5} />
                  ),
              }}
              classNames={{
                root: "relative",
                months: "flex flex-col gap-6 md:flex-row",
                month: "flex flex-col gap-3",
                month_caption:
                  "flex h-11 items-center justify-center text-tea-shade font-medium px-12 text-center text-sm",
                nav: "absolute inset-x-0 top-0 flex justify-between",
                button_previous:
                  "inline-flex size-11 items-center justify-center rounded-full text-tea-shade hover:bg-wash disabled:opacity-30",
                button_next:
                  "inline-flex size-11 items-center justify-center rounded-full text-tea-shade hover:bg-wash disabled:opacity-30",
                month_grid: "border-collapse",
                weekdays: "flex",
                weekday: "w-11 text-caption text-cloud-slate font-normal",
                week: "flex mt-0.5",
                day: "size-11 p-0 text-center",
                day_button:
                  "size-11 rounded-full text-ink transition-colors duration-150 hover:bg-wash disabled:pointer-events-none",
                today: "font-semibold text-terrace",
                selected: "[&>button]:bg-tea-shade [&>button]:text-mist",
                range_start: "[&>button]:bg-tea-shade [&>button]:text-mist rounded-s-full bg-wash",
                range_end: "[&>button]:bg-tea-shade [&>button]:text-mist rounded-e-full bg-wash",
                range_middle: "bg-wash [&>button]:bg-transparent [&>button]:text-tea-shade",
                disabled: "opacity-35",
                outside: "opacity-0 pointer-events-none",
                hidden: "invisible",
              }}
            />
          </BsContext.Provider>
          <div className="border-hairline mt-4 flex items-center justify-between gap-3 border-t pt-4">
            <Chip
              pressed={showBs}
              onClick={() => {
                setShowBs((v) => !v);
              }}
            >
              {labels.showBs}
            </Chip>
            <PopoverPrimitive.Close className="bg-tea-shade text-mist hover:bg-terrace h-11 rounded-full px-5 text-sm font-medium transition-colors">
              {labels.done}
            </PopoverPrimitive.Close>
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
