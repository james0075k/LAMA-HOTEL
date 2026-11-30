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

/** Nepali (Devanagari). Not preloaded: the browser only downloads it on /ne pages where it is used. */
export const mukta = Mukta({
  weight: ["400", "500", "600"],
  subsets: ["devanagari", "latin"],
  display: "swap",
  preload: false,
  variable: "--font-mukta",
});

export const fontVariables = `${gloock.variable} ${figtree.variable} ${mukta.variable}`;
