import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "./schema";

/*
 * Typed API client generated from the backend's OpenAPI spec (`pnpm openapi` in backend/ → schema.d.ts).
 * Paths include the /v1 prefix, so base URLs are origins only.
 *
 * - Browser: same-origin (Nginx on Hostinger, Next rewrite on the Vercel preview) — cookies are first-party.
 * - Server Components: API_INTERNAL_URL (127.0.0.1 on the VPS).
 */

export type ApiPaths = paths;

/** "http://127.0.0.1:4000/v1" → "http://127.0.0.1:4000" */
export function apiOrigin(internalUrl: string): string {
  return internalUrl.replace(/\/+$/, "").replace(/\/v1$/, "");
}

/** Read the CSRF cookie set at sign-in (name ends in "_csrf"; prefix differs per environment). */
export function readCsrfCookie(cookieHeader: string): string | undefined {
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name?.endsWith("_csrf")) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Double-submit CSRF: echo the cookie in X-CSRF-Token on every mutation (admin). */
export const csrfMiddleware: Middleware = {
  onRequest({ request }) {
    if (typeof document === "undefined" || !MUTATING.has(request.method)) return request;
    const token = readCsrfCookie(document.cookie);
    if (token) request.headers.set("x-csrf-token", token);
    return request;
  },
};

/** Browser client (client components, TanStack Query). */
export function browserApi() {
  // Absolute same-origin URL: `new Request("/v1/…")` isn't resolvable in every runtime.
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const client = createClient<paths>({ baseUrl: origin, credentials: "same-origin" });
  client.use(csrfMiddleware);
  return client;
}

/** Server client (Server Components / route handlers). Pass Next fetch options per call for ISR tags. */
export function serverApi(internalUrl: string) {
  return createClient<paths>({ baseUrl: apiOrigin(internalUrl) });
}
