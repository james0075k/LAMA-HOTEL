"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { createContext, useContext } from "react";
import { DayPicker, type DateRange, type DayButtonProps } from "react-day-picker";
import { bsDay, bsMonthYear } from "@/lib/nepali-date";

/*
 * The calendar itself (react-day-picker + BS conversion). Loaded only when a date picker opens, so pages with a
 * booking bar don't pay for it up front (date-range-picker.tsx imports this with next/dynamic).
 */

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

export interface CalendarProps {
  value: DateRange | undefined;
  onChange: (range: DateRange | undefined) => void;
  disabled: Date[];
  wide: boolean;
  showBs: boolean;
  locale: "en" | "ne";
  labels: { previousMonth: string; nextMonth: string };
}

export default function DateRangeCalendar({ value, onChange, disabled, wide, showBs, locale, labels }: CalendarProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return (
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
          month_caption: "flex h-11 items-center justify-center text-tea-shade font-medium px-12 text-center text-sm",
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
  );
}
