import type { Metadata } from "next";
import { publicEnv } from "@/lib/env";

export type Locale = "en" | "ne";

/** "/rooms" in en → "/rooms"; in ne → "/ne/rooms" (localePrefix: as-needed). */
export function localePath(path: string, locale: Locale): string {
  const clean = path === "/" ? "" : path;
  return locale === "ne" ? `/ne${clean}` : clean || "/";
}

export function absoluteUrl(path: string): string {
  return new URL(path, publicEnv.NEXT_PUBLIC_SITE_URL).toString();
}

/**
 * Nepali pages stay noindex until a native speaker has reviewed the translations (SEO skill rule).
 * Flip NEXT_PUBLIC_NE_INDEXABLE=true after review.
 */
function nepaliIndexable(): boolean {
  return publicEnv.NEXT_PUBLIC_NE_INDEXABLE === "true";
}

interface PageMetaInput {
  locale: Locale;
  /** Path without locale prefix, e.g. "/rooms/garden-room" */
  path: string;
  /** ≤ 60 characters; the layout template adds " · Yolmo Hotel". */
  title: string;
  /** ≤ 155 characters, answer-first. */
  description: string;
  image?: { url: string; alt: string; width?: number; height?: number } | undefined;
  /** Never index (booking flow, my-booking, styleguide). */
  noindex?: boolean;
  type?: "website" | "article";
}

/** Canonical + hreflang alternates + Open Graph for one page. */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  image,
  noindex,
  type = "website",
}: PageMetaInput): Metadata {
  const canonical = absoluteUrl(localePath(path, locale));
  const indexable = !noindex && publicEnv.NEXT_PUBLIC_ENV === "production" && (locale === "en" || nepaliIndexable());
  return {
    title,
    description: description.length > 155 ? `${description.slice(0, 152).trimEnd()}…` : description,
    alternates: {
      canonical,
      languages: {
        en: absoluteUrl(localePath(path, "en")),
        ne: absoluteUrl(localePath(path, "ne")),
        "x-default": absoluteUrl(localePath(path, "en")),
      },
    },
    openGraph: {
      type,
      url: canonical,
      title,
      description,
      siteName: "Yolmo Hotel",
      locale: locale === "ne" ? "ne_NP" : "en_GB",
      ...(image ? { images: [{ url: image.url, alt: image.alt, width: image.width, height: image.height }] } : {}),
    },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: !noindex },
  };
}
