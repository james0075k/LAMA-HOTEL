import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { absoluteUrl } from "@/lib/seo/metadata";
import { AI_CRAWLERS, PRIVATE_PATHS } from "@/lib/seo/routes";

/** Only production is crawlable (staging and the Vercel preview are password-protected and noindex anyway). */
export default function robots(): MetadataRoute.Robots {
  if (publicEnv.NEXT_PUBLIC_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS },
      // Named explicitly so the decision is visible (SEO_GEO_AEO §5): AI assistants may read and quote the site.
      { userAgent: AI_CRAWLERS, allow: ["/", "/llms.txt", "/llms-full.txt"], disallow: PRIVATE_PATHS },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: publicEnv.NEXT_PUBLIC_SITE_URL,
  };
}
