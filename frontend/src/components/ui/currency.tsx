"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { DisplayCurrency } from "@/lib/money";

/*
 * Currency preference (display only; bookings are always charged in NPR).
 * Kept in its own tiny module: the site layout imports it, and a layout-level client module must not share a file
 * with page components (Next would then list a page's whole chunk set for it on every route).
 */
export interface CurrencyState {
  currency: DisplayCurrency;
  setCurrency: (c: DisplayCurrency) => void;
  /** Units of foreign currency per 1 NPR. Supplied by the API from Phase 5; empty = no estimates. */
  rates: Partial<Record<Exclude<DisplayCurrency, "NPR">, number>>;
}
const CurrencyContext = createContext<CurrencyState | null>(null);
const NO_RATES: CurrencyState["rates"] = {};

export function CurrencyProvider({
  children,
  rates = NO_RATES,
}: {
  children: ReactNode;
  rates?: CurrencyState["rates"];
}) {
  const [currency, setCurrency] = useState<DisplayCurrency>("NPR");
  const value = useMemo(() => ({ currency, setCurrency, rates }), [currency, rates]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency(): CurrencyState {
  return useContext(CurrencyContext) ?? { currency: "NPR", setCurrency: () => undefined, rates: NO_RATES };
}
