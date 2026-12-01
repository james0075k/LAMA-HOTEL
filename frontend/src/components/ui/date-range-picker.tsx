"use client";

import * as PopoverPrimitive from "@radix-ui/react-popover";
import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarIcon } from "@/components/icons/animated";
import { useHoverActive } from "@/hooks/use-hover-active";
import { nightsBetween } from "@/lib/nights";
import { cn } from "@/lib/utils";
import { Chip } from "./chip";
import { fieldControlClasses } from "./input";
import { Skeleton } from "./skeleton";

// The calendar (react-day-picker + BS converter) loads on first open, not with the page.
const Calendar = dynamic(() => import("./date-range-calendar"), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-77" />,
});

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
          <Calendar
            value={value}
            onChange={onChange}
            disabled={disabled}
            wide={wide}
            showBs={showBs}
            locale={locale}
            labels={{ previousMonth: labels.previousMonth, nextMonth: labels.nextMonth }}
          />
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
