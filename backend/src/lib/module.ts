import { rateLimit } from "express-rate-limit";
import type { AppContext } from "./context";
import { ErrorCode, errorBody, requestIdOf } from "./errors";

/** After an admin mutation: drop cached public responses and ask the frontends to re-render ISR pages. */
export async function invalidate(ctx: AppContext, tags: string[]): Promise<void> {
  await ctx.cache.bust(tags);
  ctx.revalidate.notify(tags);
}

/** Public forms (enquiries, reservations, newsletter): FORM_RATE_LIMIT_PER_HOUR (default 10) per IP per hour. */
export function formLimiter(ctx: AppContext, name: string) {
  return rateLimit({
    windowMs: 60 * 60_000,
    limit: ctx.env.FORM_RATE_LIMIT_PER_HOUR,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(ctx.rateLimitStore ? { store: ctx.rateLimitStore(`rl:form:${name}:`), passOnStoreError: true } : {}),
    handler: (req, res) => {
      res
        .status(429)
        .json(
          errorBody(
            ErrorCode.RATE_LIMITED,
            "We've received several requests from you already. Please wait an hour, or message us on WhatsApp.",
            requestIdOf(req),
          ),
        );
    },
  });
}

/** Public list caches: short TTL, busted on every admin edit anyway. */
export const PUBLIC_TTL = 300;
