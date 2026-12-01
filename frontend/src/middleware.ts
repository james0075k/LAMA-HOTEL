import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/basic-auth";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

/** The CSRF cookie lives as long as the refresh session and is readable at every path (the refresh cookie isn't). */
function hasSession(req: NextRequest): boolean {
  return req.cookies.getAll().some((c) => c.name.endsWith("_csrf") && c.value !== "");
}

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

  const { pathname } = req.nextUrl;
  // Staff area: no session cookie → sign-in page (convenience only; the API enforces auth on every request).
  if (pathname.startsWith("/admin") && !pathname.startsWith("/admin/login") && !hasSession(req)) {
    const login = req.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = `?next=${encodeURIComponent(pathname + req.nextUrl.search)}`;
    const redirect = NextResponse.redirect(login);
    redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }

  // /admin is not localised.
  const res = pathname.startsWith("/admin") ? NextResponse.next() : intl(req);

  if (nonPublic || req.nextUrl.pathname.startsWith("/admin")) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return res;
}

export const config = {
  // Skip Next internals, the API proxy, route handlers and files with an extension (images, robots.txt, …).
  matcher: ["/((?!_next|_vercel|v1/|api/|.*\\..*).*)"],
};
