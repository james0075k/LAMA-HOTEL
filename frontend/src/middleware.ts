import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/basic-auth";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

const NON_PUBLIC_ENVS = new Set(["preview", "staging"]);

export default function middleware(req: NextRequest): NextResponse {
  const appEnv = process.env.NEXT_PUBLIC_ENV ?? "local";
  const nonPublic = NON_PUBLIC_ENVS.has(appEnv);

  // Vercel client preview: password-protect everything. On Hostinger staging Nginx does this (leave the var empty).
  // Empty string = off (Hostinger), same as unset.
  const expected = process.env.PREVIEW_BASIC_AUTH?.trim() ?? "";
  if (!isAuthorized(req.headers.get("authorization"), expected === "" ? undefined : expected)) {
    return new NextResponse("Authentication required", {
      status: 401,
      headers: {
        "WWW-Authenticate": 'Basic realm="Yolmo preview", charset="UTF-8"',
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  // /admin is not localised.
  const res = req.nextUrl.pathname.startsWith("/admin") ? NextResponse.next() : intl(req);

  if (nonPublic || req.nextUrl.pathname.startsWith("/admin")) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  // Skip Next internals, the API proxy, route handlers and files with an extension (images, robots.txt, …).
  matcher: ["/((?!_next|_vercel|v1/|api/|.*\\..*).*)"],
};
