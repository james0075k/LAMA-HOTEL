import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Router, type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { AppContext } from "./lib/context";
import { AppError, ErrorCode, errorBody, requestIdOf } from "./lib/errors";
import { rejectNulBytes } from "./lib/input-guard";
import { logger } from "./lib/logger";
import { openApiDocument } from "./lib/openapi";
import { authenticate } from "./middleware/auth";
import { errorHandler, notFound } from "./middleware/error-handler";
import { genRequestId } from "./middleware/request-id";
import { auditRoutes } from "./modules/audit/routes";
import { adminBookingsRoutes } from "./modules/admin-bookings/routes";
import { adminOpsRoutes } from "./modules/admin-ops/routes";
import { authRoutes } from "./modules/auth/routes";
import { bookingsRoutes } from "./modules/bookings/routes";
import { contentRoutes } from "./modules/content/routes";
import { diningRoutes } from "./modules/dining/routes";
import { eventsRoutes } from "./modules/events/routes";
import { experiencesRoutes } from "./modules/experiences/routes";
import { faqsRoutes } from "./modules/faqs/routes";
import { type HealthDeps, healthRouter } from "./modules/health/routes";
import { mediaRoutes } from "./modules/media/routes";
import { newsletterRoutes } from "./modules/newsletter/routes";
import { postsRoutes } from "./modules/posts/routes";
import { ratesRoutes } from "./modules/rates/routes";
import { reviewsRoutes } from "./modules/reviews/routes";
import { roomsRoutes } from "./modules/rooms/routes";
import { settingsRoutes } from "./modules/settings/routes";
import { sitemapRoutes } from "./modules/sitemap/routes";
import { usersRoutes } from "./modules/users/routes";

/** Every feature module. Each registers its own OpenAPI paths when built. */
export const modules = [
  authRoutes,
  usersRoutes,
  auditRoutes,
  settingsRoutes,
  roomsRoutes,
  experiencesRoutes,
  faqsRoutes,
  contentRoutes,
  postsRoutes,
  reviewsRoutes,
  eventsRoutes,
  diningRoutes,
  newsletterRoutes,
  mediaRoutes,
  bookingsRoutes,
  adminBookingsRoutes,
  ratesRoutes,
  adminOpsRoutes,
  sitemapRoutes,
] as const;

/** Builds the Express app. Dependencies are injected so tests use memory cache/queues and a test DB. */
export function createApp(ctx: AppContext, health: HealthDeps): Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind Nginx on the VPS: trust only the loopback proxy so req.ip is the real client IP.
  app.set("trust proxy", "loopback");

  app.use(pinoHttp({ logger, genReqId: genRequestId, autoLogging: { ignore: (req) => req.url === "/v1/healthz" } }));
  app.use(helmet());
  // Browsers call us same-origin through /v1, so CORS is only for explicitly listed server-side origins.
  app.use(cors({ origin: ctx.env.CORS_ORIGINS, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(rejectNulBytes);

  const v1 = Router();
  v1.use(healthRouter(health));
  v1.use(
    rateLimit({
      windowMs: 60_000,
      limit: ctx.env.RATE_LIMIT_PER_MIN,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      ...(ctx.rateLimitStore ? { store: ctx.rateLimitStore("rl:v1:"), passOnStoreError: true } : {}),
      handler: (req, res) => {
        res
          .status(429)
          .json(errorBody(ErrorCode.RATE_LIMITED, "Too many requests. Please wait a minute.", requestIdOf(req)));
      },
    }),
  );
  v1.use(authenticate(ctx));

  // OpenAPI spec. Public outside production; staff-only in production (ARCHITECTURE §6).
  v1.get("/docs", (req, res, next) => {
    if (ctx.env.NODE_ENV === "production" && !req.user) {
      next(new AppError(ErrorCode.UNAUTHENTICATED, 401, "Please sign in."));
      return;
    }
    res.json(openApiDocument());
  });

  for (const build of modules) v1.use(build(ctx));

  app.use("/v1", v1);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
