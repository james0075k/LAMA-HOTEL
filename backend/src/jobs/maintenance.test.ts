import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppContext } from "../lib/context";

const expire = vi.fn<() => Promise<number>>();
vi.mock("../modules/bookings/routes", () => ({ expireHoldsJob: () => expire }));

const { startMaintenanceInterval } = await import("./maintenance");

afterEach(() => {
  vi.useRealTimers();
  expire.mockReset();
});

describe("expire-holds interval (single process, no Redis)", () => {
  it("runs every minute, never overlaps itself, survives failures and stops cleanly", async () => {
    vi.useFakeTimers();
    let release: (n: number) => void = () => undefined;
    expire.mockImplementationOnce(() => new Promise<number>((r) => (release = r)));
    expire.mockRejectedValueOnce(new Error("db down"));
    expire.mockResolvedValue(2);
    const stop = startMaintenanceInterval({} as AppContext);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(expire).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000); // first run still busy → skipped
    expect(expire).toHaveBeenCalledTimes(1);
    release(0);
    await vi.advanceTimersByTimeAsync(60_000); // fails, logged
    await vi.advanceTimersByTimeAsync(60_000); // works again
    expect(expire).toHaveBeenCalledTimes(3);

    stop();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(expire).toHaveBeenCalledTimes(3);
  });
});
