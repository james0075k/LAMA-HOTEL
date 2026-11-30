import { Router } from "express";
import { ErrorCode, errorBody, requestIdOf } from "../../lib/errors";
import { withTimeout } from "../../lib/with-timeout";

export interface HealthDeps {
  version: string;
  checkDb: () => Promise<void>;
  /** Omit when Redis isn't configured (local dev): readiness then reports "skipped" instead of a false "ok". */
  checkRedis?: () => Promise<void>;
  timeoutMs?: number;
}

type CheckResult = "ok" | "fail" | "skipped";

export function healthRouter({ version, checkDb, checkRedis, timeoutMs = 2000 }: HealthDeps): Router {
  const router = Router();

  // Liveness: the process is up. The deploy smoke test compares `version` with the SHA it just shipped.
  router.get("/healthz", (_req, res) => {
    res.set("Cache-Control", "no-store").json({ status: "ok", version });
  });

  // Readiness: dependencies reachable. 503 tells uptime monitors and the deploy script we're not ready.
  router.get("/readyz", async (req, res) => {
    const run = async (name: string, fn: () => Promise<void>): Promise<CheckResult> => {
      try {
        await withTimeout(fn(), timeoutMs, name);
        return "ok";
      } catch (err) {
        req.log.warn({ err, check: name }, "readiness check failed");
        return "fail";
      }
    };
    const [db, redis] = await Promise.all([
      run("db", checkDb),
      checkRedis ? run("redis", checkRedis) : Promise.resolve<CheckResult>("skipped"),
    ]);
    const checks = { db, redis };
    res.set("Cache-Control", "no-store");
    if (db === "ok" && redis !== "fail") {
      res.json({ status: "ok", version, checks });
      return;
    }
    res
      .status(503)
      .json(errorBody(ErrorCode.SERVICE_UNAVAILABLE, "A dependency is not reachable.", requestIdOf(req), checks));
  });

  return router;
}
