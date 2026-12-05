"use client";

import { whatsappHref } from "@/lib/contact";

/**
 * Last-resort error screen (app/global-error.tsx). It replaces the root layout, so there is no next-intl provider,
 * no fonts and possibly no CSS: plain markup, inline styles, both languages built in.
 * The strings mirror `errors.*` in messages/{en,ne}.json — a unit test fails if they drift.
 */
export const GLOBAL_ERROR_COPY = {
  en: {
    title: "Something didn't load",
    body: "Please try again. If it keeps happening, message us on WhatsApp and we'll help you directly.",
    retry: "Try again",
    whatsapp: "WhatsApp",
  },
  ne: {
    title: "केही कुरा लोड भएन",
    body: "फेरि प्रयास गर्नुहोस्। बारम्बार भइरहे ह्वाट्सएपमा सन्देश पठाउनुहोस्, हामी सिधै सहयोग गर्नेछौं।",
    retry: "फेरि प्रयास गर्नुहोस्",
    whatsapp: "ह्वाट्सएप",
  },
} as const;

export type ErrorLocale = keyof typeof GLOBAL_ERROR_COPY;

/** `/ne` and `/ne/...` are Nepali; everything else (including /admin) is English. */
export function localeFromPath(pathname: string): ErrorLocale {
  return /^\/ne(\/|$)/.test(pathname) ? "ne" : "en";
}

// token-ok: this screen may render without globals.css, so it carries the token values (tea-shade, ink) itself.
const TEA_SHADE = "#1e3a2c"; // token-ok: --color-tea-shade
const INK = "#16211b"; // token-ok: --color-ink

const button = {
  font: "inherit",
  padding: "0.75rem 1.25rem",
  borderRadius: "999px",
  border: `1px solid ${TEA_SHADE}`,
  cursor: "pointer",
  textDecoration: "none",
} as const;

export function GlobalErrorContent({
  locale,
  digest,
  onRetry,
  whatsappNumber,
}: {
  locale: ErrorLocale;
  digest?: string | undefined;
  onRetry: () => void;
  whatsappNumber?: string | undefined;
}) {
  const t = GLOBAL_ERROR_COPY[locale];
  const wa = whatsappHref(whatsappNumber);
  return (
    <main
      role="alert"
      style={{
        maxWidth: "36rem",
        margin: "0 auto",
        padding: "4rem 1.5rem",
        fontFamily: "system-ui, sans-serif",
        color: INK,
      }}
    >
      <h1 style={{ fontSize: "1.75rem", lineHeight: 1.2, margin: "0 0 1rem" }}>{t.title}</h1>
      <p style={{ lineHeight: 1.6, margin: "0 0 1.5rem" }}>{t.body}</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <button type="button" onClick={onRetry} style={{ ...button, background: TEA_SHADE, color: "white" }}>
          {t.retry}
        </button>
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...button, background: "transparent", color: TEA_SHADE }}
          >
            {t.whatsapp}
          </a>
        )}
      </div>
      {digest && <p style={{ fontSize: "0.8rem", marginTop: "2rem", opacity: 0.7 }}>#{digest}</p>}
    </main>
  );
}
