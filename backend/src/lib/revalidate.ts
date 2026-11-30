import { logger } from "./logger";

/** Tells each frontend (Hostinger + Vercel preview) to refresh ISR pages for these tags after an admin edit. */
export interface Revalidator {
  notify(tags: string[]): void;
}

export function httpRevalidator(targets: string[], secret: string | undefined): Revalidator {
  return {
    notify(tags) {
      if (!secret || targets.length === 0 || tags.length === 0) return;
      for (const base of targets) {
        const url = `${base.replace(/\/+$/, "")}/api/revalidate`;
        void fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ secret, tags }),
          signal: AbortSignal.timeout(3000),
        })
          .then((res) => {
            if (!res.ok) logger.warn({ url, status: res.status, tags }, "revalidate rejected");
          })
          .catch((err: unknown) => {
            logger.warn({ err, url, tags }, "revalidate failed");
          });
      }
    },
  };
}

export function recordingRevalidator(): Revalidator & { calls: string[][] } {
  const calls: string[][] = [];
  return {
    calls,
    notify(tags) {
      calls.push(tags);
    },
  };
}
