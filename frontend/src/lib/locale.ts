import type { routing } from "@/i18n/routing";

export type Locale = (typeof routing.locales)[number];

/** Route param → supported locale (the [locale] layout already 404s anything else). */
export function asLocale(value: string): Locale {
  return value === "ne" ? "ne" : "en";
}

export type LocaleParams = Promise<{ locale: string }>;
