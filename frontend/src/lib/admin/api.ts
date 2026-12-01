import createClient from "openapi-fetch";
import { csrfMiddleware } from "@/lib/api/client";
import type { components, paths } from "@/lib/api/schema";

/*
 * Staff API client. Same origin, cookie auth, CSRF header on mutations. Access tokens last 15 minutes: on a 401 the
 * client refreshes once (single flight) and retries; if that fails the session is over → sign-in page.
 */

export type S = components["schemas"];

let refreshing: Promise<boolean> | null = null;

function refreshOnce(): Promise<boolean> {
  refreshing ??= fetch("/v1/auth/refresh", { method: "POST", credentials: "same-origin" })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => {
      setTimeout(() => {
        refreshing = null;
      }, 0);
    });
  return refreshing;
}

export function toSignIn(): void {
  if (window.location.pathname.startsWith("/admin/login")) return;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.assign(`/admin/login?next=${next}`);
}

async function authFetch(input: Request): Promise<Response> {
  const retry = input.clone();
  const res = await fetch(input);
  const path = new URL(input.url).pathname;
  if (res.status !== 401 || path.startsWith("/v1/auth/")) return res;
  if (await refreshOnce()) {
    // The CSRF cookie may have rotated with the refresh: re-apply it.
    const again = new Request(retry);
    const token = /(?:^|;\s*)[^=]*_csrf=([^;]+)/.exec(document.cookie)?.[1];
    if (token && retry.method !== "GET") again.headers.set("x-csrf-token", decodeURIComponent(token));
    return fetch(again);
  }
  toSignIn();
  return res;
}

let client: ReturnType<typeof createClient<paths>> | null = null;

export function adminApi() {
  if (!client) {
    client = createClient<paths>({ baseUrl: window.location.origin, credentials: "same-origin", fetch: authFetch });
    client.use(csrfMiddleware);
  }
  return client;
}

export interface Failure {
  status: number;
  code: string;
  message: string;
  fields: Record<string, string>;
}

export class AdminApiError extends Error {
  constructor(public readonly failure: Failure) {
    super(failure.message || "Something went wrong. Try again.");
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: { path?: string; message?: string }[] };
}

/** openapi-fetch result → data, or a typed error with field messages (for setError on forms). */
export async function call<T>(p: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let r: { data?: T; error?: unknown; response: Response };
  try {
    r = await p;
  } catch {
    throw new AdminApiError({
      status: 0,
      code: "NETWORK",
      message: "No connection. Check the internet and try again.",
      fields: {},
    });
  }
  if (r.response.ok) return r.data as T;
  const body = r.error as ErrorBody | undefined;
  const fields: Record<string, string> = {};
  for (const d of body?.error?.details ?? [])
    if (d.path && d.message && !(d.path in fields)) fields[d.path] = d.message;
  throw new AdminApiError({
    status: r.response.status,
    code: body?.error?.code ?? "UNKNOWN",
    message: body?.error?.message ?? `Request failed (${String(r.response.status)}).`,
    fields,
  });
}

/** Message for a toast / alert from any thrown value. */
export function errorText(e: unknown): string {
  return e instanceof AdminApiError ? e.message : "Something went wrong. Try again.";
}
