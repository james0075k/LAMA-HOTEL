// Real Redis: runs in CI (service container) or locally when REDIS_URL is set; skipped otherwise.
import { Redis } from "ioredis";
import { afterAll, describe, expect, it, vi } from "vitest";
import { redisCache } from "../../src/lib/cache";
import { bullMailQueue, startMailWorker, type Mailer } from "../../src/mail/mail";

const url = process.env.TEST_REDIS_URL;

describe.runIf(Boolean(url))("with a real Redis", () => {
  const prefix = `yolmo:test:${String(Date.now())}`;
  let redis: Redis | undefined;
  const r = () => (redis ??= new Redis(url ?? ""));

  afterAll(async () => {
    const keys = await r().keys(`${prefix}*`);
    if (keys.length) await r().del(...keys);
    r().disconnect();
  });

  it("redisCache serves from cache and busts by tag", async () => {
    const cache = redisCache(r(), prefix);
    const fn = vi.fn().mockResolvedValue({ n: 1 });
    await cache.wrap("rooms:en", 60, ["rooms"], fn);
    await expect(cache.wrap("rooms:en", 60, ["rooms"], fn)).resolves.toEqual({ n: 1 });
    expect(fn).toHaveBeenCalledTimes(1);
    await cache.bust(["rooms"]);
    await cache.wrap("rooms:en", 60, ["rooms"], fn);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("BullMQ mail queue → worker → mailer", async () => {
    const sent: string[] = [];
    const mailer: Mailer = {
      send: (m) => {
        sent.push(m.subject);
        return Promise.resolve();
      },
    };
    const connection = { url: url ?? "" };
    const fallback = { enqueue: vi.fn(() => Promise.resolve()) };
    const queue = bullMailQueue(connection.url, prefix, fallback);
    const worker = startMailWorker(connection, prefix, mailer);
    await queue.enqueue({
      template: "newsletterConfirm",
      to: "a@b.np",
      locale: "en",
      data: { confirmUrl: "https://x" },
    });
    await vi.waitFor(
      () => {
        expect(sent).toEqual(["Confirm your Yolmo newsletter"]);
      },
      { timeout: 10_000 },
    );
    // Redis was up: the job went through the queue, never the direct-send fallback.
    expect(fallback.enqueue).not.toHaveBeenCalled();
    await worker.close();
    await queue.close();
  });
});
