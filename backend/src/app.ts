import compression from "compression";
import cors from "cors";
import express, { type Express } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { ErrorCode, errorBody, requestIdOf } from "./lib/errors";
import { logger } from "./lib/logger";
import { errorHandler, notFound } from "./middleware/error-handler";
import { genRequestId } from "./middleware/request-id";
import { type HealthDeps, healthRouter } from "./modules/health/routes";

export interface AppDeps {
  health: HealthDeps;
  corsOrigins: string[];
  rateLimitPerMin: number;
}

/** Builds the Express app. Dependencies are injected so tests never need a real DB or Redis. */
export function createApp({ health, corsOrigins, rateLimitPerMin }: AppDeps): Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind Nginx on the VPS: trust only the loopback proxy so req.ip is the real client IP.
  app.set("trust proxy", "loopback");

  app.use(pinoHttp({ logger, genReqId: genRequestId, autoLogging: { ignore: (req) => req.url === "/v1/healthz" } }));
  app.use(helmet());
  // Browsers call us same-origin through /v1, so CORS is only for explicitly listed server-side origins.
  app.use(cors({ origin: corsOrigins, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: "100kb" }));

  const v1 = express.Router();
  v1.use(healthRouter(health));
  v1.use(
    rateLimit({
      windowMs: 60_000,
      limit: rateLimitPerMin,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (req, res) => {
        res
          .status(429)
          .json(errorBody(ErrorCode.RATE_LIMITED, "Too many requests. Please wait a minute.", requestIdOf(req)));
      },
    }),
  );
  // Feature modules mount here from Phase 3 (rooms, availability, bookings, …).

  app.use("/v1", v1);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
