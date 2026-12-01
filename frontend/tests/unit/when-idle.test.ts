import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { afterIdleOrInteraction, whenIdle } from "@/lib/when-idle";

let idleCallbacks: (() => void)[] = [];

beforeEach(() => {
  idleCallbacks = [];
  vi.stubGlobal("requestIdleCallback", (cb: () => void) => idleCallbacks.push(cb));
  vi.stubGlobal("cancelIdleCallback", (id: number) => {
    idleCallbacks[id - 1] = () => undefined;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const runIdle = () => {
  for (const cb of idleCallbacks) cb();
};

describe("whenIdle", () => {
  it("runs once the page is loaded and idle, and can be cancelled", () => {
    const a = vi.fn();
    const b = vi.fn();
    whenIdle(a);
    const cancel = whenIdle(b);
    cancel();
    runIdle();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });
});

describe("afterIdleOrInteraction", () => {
  it("fires on the first interaction, before idle — and only once", () => {
    const cb = vi.fn();
    afterIdleOrInteraction(cb);
    window.dispatchEvent(new Event("pointerdown"));
    window.dispatchEvent(new Event("keydown"));
    runIdle();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("fires on idle when nobody interacts", () => {
    const cb = vi.fn();
    afterIdleOrInteraction(cb);
    runIdle();
    window.dispatchEvent(new Event("pointerdown"));
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("never fires after cancel", () => {
    const cb = vi.fn();
    const cancel = afterIdleOrInteraction(cb);
    cancel();
    window.dispatchEvent(new Event("keydown"));
    runIdle();
    expect(cb).not.toHaveBeenCalled();
  });
});
