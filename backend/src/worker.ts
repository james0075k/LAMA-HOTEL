// Background worker (PM2 "worker"): BullMQ consumers — mail, and the every-minute expire-holds job.
import { buildContext } from "./bootstrap";
import { parseEnv } from "./config/env";
import { startMaintenanceWorker } from "./jobs/maintenance";
import { logger } from "./lib/logger";
import { RELEASE_SHA } from "./lib/release";
import { logMailer, smtpMailer, startMailWorker } from "./mail/mail";

const env = parseEnv(process.env);
const keepAlive = setInterval(() => undefined, 60_000);

const closers: (() => Promise<void>)[] = [];

if (env.REDIS_URL) {
  const connection = { url: env.REDIS_URL };
  const prefix = `yolmo:${env.COOKIE_PREFIX}`;
  const mailer = env.SMTP_URL ? smtpMailer(env.SMTP_URL, env.MAIL_FROM) : logMailer;
  const mail = startMailWorker(connection, prefix, mailer);
  closers.push(() => mail.close());
  const maintenance = await startMaintenanceWorker(buildContext(env), connection, prefix);
  closers.push(() => maintenance.close());
  logger.info({ release: RELEASE_SHA, queues: ["mail", "maintenance"] }, "Worker ready");
} else {
  logger.info({ release: RELEASE_SHA }, "Worker idle: no REDIS_URL (the API sends mail inline in this mode)");
}

async function shutdown(): Promise<void> {
  clearInterval(keepAlive);
  await Promise.allSettled(closers.map((c) => c()));
  process.exit(0);
}
process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
