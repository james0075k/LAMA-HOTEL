import type { AbstractIntlMessages } from "next-intl";

/** Namespaces used by client components (useTranslations in "use client" files). Keep in sync — a unit test checks it. */
export const CLIENT_NAMESPACES = [
  "booking",
  "common",
  "dining",
  "errors",
  "events",
  "forms",
  "home",
  "nav",
  "newsletter",
  "site",
  "ui",
] as const;

/**
 * Namespaces only a few pages need on the client. Those pages wrap their content in a nested NextIntlClientProvider
 * (see components/booking/book-messages.tsx) so every other page doesn't download these strings.
 */
export const PAGE_SCOPED_NAMESPACES = ["book"] as const;

export function pickMessages(messages: AbstractIntlMessages, namespaces: readonly string[]): AbstractIntlMessages {
  return Object.fromEntries(Object.entries(messages).filter(([k]) => namespaces.includes(k)));
}
