import type { MetadataRoute } from "next";
import { api } from "@/lib/api/server";
import { publicEnv } from "@/lib/env";
import { absoluteUrl, localePath, type Locale } from "@/lib/seo/metadata";
import { INDEXABLE_PAGES } from "@/lib/seo/routes";

export const revalidate = 3600;

/**
 * sitemap.xml: every indexable page with hreflang alternates. Nepali URLs are listed only once the Nepali copy has
 * been reviewed (NEXT_PUBLIC_NE_INDEXABLE) — until then /ne pages are noindex and would only add noise.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const locales: Locale[] = publicEnv.NEXT_PUBLIC_NE_INDEXABLE === "true" ? ["en", "ne"] : ["en"];
  const index = await api.sitemap();
  const contentDate = new Map((index?.content ?? []).map((c) => [c.page, new Date(c.updatedAt)]));
  const latestPost = index?.posts[0] ? new Date(index.posts[0].updatedAt) : undefined;

  const entry = (path: string, priority: number, lastModified?: Date): MetadataRoute.Sitemap =>
    locales.map((locale) => ({
      url: absoluteUrl(localePath(path, locale)),
      ...(lastModified ? { lastModified } : {}),
      priority,
      alternates: {
        languages: Object.fromEntries(
          [...locales, "x-default" as const].map((l) => [
            l,
            absoluteUrl(localePath(path, l === "x-default" ? "en" : l)),
          ]),
        ),
      },
    }));

  return [
    ...INDEXABLE_PAGES.flatMap((p) =>
      entry(
        p.path,
        p.priority,
        p.contentPage ? contentDate.get(p.contentPage) : p.path === "/journal" ? latestPost : undefined,
      ),
    ),
    ...(index?.rooms ?? []).flatMap((r) => entry(`/rooms/${r.slug}`, 0.8, new Date(r.updatedAt))),
    ...(index?.experiences ?? []).flatMap((e) => entry(`/experiences/${e.slug}`, 0.7, new Date(e.updatedAt))),
    ...(index?.posts ?? []).flatMap((p) => entry(`/journal/${p.slug}`, 0.6, new Date(p.updatedAt))),
  ];
}
