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

export function pickMessages(messages: AbstractIntlMessages, namespaces: readonly string[]): AbstractIntlMessages {
  return Object.fromEntries(Object.entries(messages).filter(([k]) => namespaces.includes(k)));
}
