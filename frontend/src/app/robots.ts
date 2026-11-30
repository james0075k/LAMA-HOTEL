import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";

// Full robots + sitemap rules land in Phase 7. Until then only production may be crawled.
export default function robots(): MetadataRoute.Robots {
  if (publicEnv.NEXT_PUBLIC_ENV !== "production") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/book", "/my-booking"] },
    host: publicEnv.NEXT_PUBLIC_SITE_URL,
  };
}
