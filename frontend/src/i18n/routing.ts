import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ne"],
  defaultLocale: "en",
  // English lives at "/", Nepali at "/ne/…" — clean URLs for the main audience, hreflang handled in Phase 7.
  localePrefix: "as-needed",
});

export type Locale = (typeof routing.locales)[number];
