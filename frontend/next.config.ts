import { createRequire } from "node:module";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const require = createRequire(import.meta.url);
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const appEnv = process.env.NEXT_PUBLIC_ENV ?? "local";
const proxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "") ?? "";

// Hostinger builds (staging/production) ship the Redis cache handler so ISR + revalidateTag are shared by every
// PM2 instance. The handler itself falls back to in-memory when REDIS_URL is missing at runtime.
// Note: next.config is evaluated at BUILD time for standalone output, so this must not depend on runtime-only vars.
const useRedisCache = appEnv === "staging" || appEnv === "production";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  // Standalone Next 15 otherwise builds the middleware URL as http://localhost:<port>, which differs from the router origin
  // (HOSTNAME=127.0.0.1): next-intl rewrites are then proxied as "external" and redirects leak localhost to browsers.
  // Using the router initURL keeps them same-origin. Only affects Pages Router _next/data URLs otherwise (unused).
  skipMiddlewareUrlNormalize: true,
  // Metadata always in <head> (no streaming into <body>): link-preview bots and smaller crawlers only read the head,
  // and Lighthouse fails meta-description otherwise. ISR caches the result, so the cost is a one-off per page.
  htmlLimitedBots: /.*/,
  ...(useRedisCache ? { cacheHandler: require.resolve("./cache-handler.mjs"), cacheMaxMemorySize: 0 } : {}),
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com" }],
  },
  rewrites() {
    // Vercel preview + local dev: same-origin /v1 → API. On Hostinger Nginx routes /v1 before Next ever sees it.
    if (!proxyTarget) return Promise.resolve([]);
    return Promise.resolve([{ source: "/v1/:path*", destination: `${proxyTarget}/v1/:path*` }]);
  },
  headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
    ];
    if (appEnv === "preview" || appEnv === "staging") {
      base.push({ key: "X-Robots-Tag", value: "noindex, nofollow" });
    }
    return Promise.resolve([{ source: "/:path*", headers: base }]);
  },
};

export default withNextIntl(nextConfig);
