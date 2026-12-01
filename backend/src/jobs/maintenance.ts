import { Queue, Worker, type ConnectionOptions } from "bullmq";
import type { AppContext } from "../lib/context";
import { logger } from "../lib/logger";
import { expireHoldsJob } from "../modules/bookings/routes";

/*
 * Every-minute housekeeping (ARCHITECTURE §5.5). Jobs are idempotent: running twice, or on two processes, is harmless
 * because every state change is a conditional update.
 */

export const MAINTENANCE_QUEUE = "maintenance";
const EVERY_MS = 60_000;

/** Worker process (Redis): one repeatable BullMQ job — runs once a minute across the whole cluster. */
export async function startMaintenanceWorker(ctx: AppContext, connection: ConnectionOptions, prefix: string) {
  const expire = expireHoldsJob(ctx);
  const queue = new Queue(MAINTENANCE_QUEUE, { connection, prefix });
  await queue.upsertJobScheduler("expire-holds", { every: EVERY_MS }, { name: "expire-holds" });
  const worker = new Worker(
    MAINTENANCE_QUEUE,
    async (job) => {
      if (job.name === "expire-holds") {
        const n = await expire();
        if (n > 0) logger.info({ expired: n }, "expired unpaid holds");
      }
    },
    { connection, prefix, concurrency: 1 },
  );
  worker.on("failed", (job, err) => {
    logger.error({ err, job: job?.name }, "maintenance job failed");
  });
  return {
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}

/** Single process without Redis (local dev): a plain interval in the API. */
export function startMaintenanceInterval(ctx: AppContext): () => void {
  const expire = expireHoldsJob(ctx);
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    expire()
      .then((n) => {
        if (n > 0) logger.info({ expired: n }, "expired unpaid holds");
      })
      .catch((err: unknown) => {
        logger.error({ err }, "expire-holds failed");
      })
      .finally(() => {
        running = false;
      });
  }, EVERY_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
  };
}
