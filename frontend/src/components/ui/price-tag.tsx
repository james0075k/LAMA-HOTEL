"use client";

import { useLocale } from "next-intl";
import { useCurrency } from "./currency";
import { formatEstimate, formatNPR, type DisplayCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

export { CurrencyProvider, useCurrency } from "./currency";

/* ── PriceTag ── */
interface PriceTagProps {
  amountPaisa: number;
  /** "per night", "per person" … (already translated) */
  unit?: string;
  /** "From" prefix (already translated) */
  prefix?: string;
  /** What's included, e.g. "Breakfast included, taxes extra" */
  note?: string;
  size?: "md" | "lg";
  className?: string;
}

/** "NPR 12,500 per night" + optional "≈ USD 94" estimate in smaller slate text. */
export function PriceTag({ amountPaisa, unit, prefix, note, size = "md", className }: PriceTagProps) {
  const locale = useLocale() === "ne" ? "ne" : "en";
  const { currency, rates } = useCurrency();
  const rate = currency === "NPR" ? undefined : rates[currency];
  const estimate = currency !== "NPR" && rate ? formatEstimate(amountPaisa, currency, rate) : undefined;

  return (
    <div className={cn("flex flex-col", className)}>
      <p className="text-ink">
        {prefix && <span className="text-cloud-slate me-1 text-sm">{prefix}</span>}
        <span className={cn("font-semibold tabular-nums", size === "lg" ? "text-h4" : "text-lead")}>
          {formatNPR(amountPaisa, locale)}
        </span>
        {unit && <span className="text-cloud-slate ms-1 text-sm">{unit}</span>}
      </p>
      {estimate && <p className="text-cloud-slate text-sm tabular-nums">{estimate}</p>}
      {note && <p className="text-cloud-slate text-sm">{note}</p>}
    </div>
  );
}

/* ── Switch ── */
export function CurrencySwitch({ label }: { label: string }) {
  const { currency, setCurrency, rates } = useCurrency();
  const options: DisplayCurrency[] = ["NPR", ...(Object.keys(rates) as Exclude<DisplayCurrency, "NPR">[])];
  return (
    <div role="radiogroup" aria-label={label} className="border-hairline-strong inline-flex rounded-full border p-1">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={currency === c}
          onClick={() => {
            setCurrency(c);
          }}
          className={cn(
            "min-h-9 min-w-14 rounded-full px-3 text-sm font-medium transition-colors duration-150",
            currency === c ? "bg-tea-shade text-mist" : "text-cloud-slate hover:text-tea-shade",
          )}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
