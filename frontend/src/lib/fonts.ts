import { Figtree, Gloock, Mukta } from "next/font/google";

/** Display — headlines only. Sharp, high-contrast, tea-label feel. */
export const gloock = Gloock({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  variable: "--font-gloock",
});

/** Text + UI. */
export const figtree = Figtree({
  subsets: ["latin", "latin-ext"],
  display: "swap",
  variable: "--font-figtree",
});

/**
 * Nepali (Devanagari). Not preloaded: the browser only downloads it on /ne pages where it is used.
 * display "optional": because it can't be preloaded, a late swap reflowed every Nepali page (CLS 0.09, budget 0.05).
 * With "optional" the browser uses Mukta if it arrives within ~100 ms, otherwise keeps the system Devanagari font for
 * that page view (no shift) — Mukta is cached for the next page. Phase 7 performance pass, 2026-12-01.
 */
export const mukta = Mukta({
  weight: ["400", "500", "600"],
  subsets: ["devanagari", "latin"],
  display: "optional",
  preload: false,
  variable: "--font-mukta",
});

export const fontVariables = `${gloock.variable} ${figtree.variable} ${mukta.variable}`;
