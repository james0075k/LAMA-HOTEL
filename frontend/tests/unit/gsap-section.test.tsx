import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GsapSection } from "@/components/motion/gsap-section";

// Performance contract (Phase 7): GSAP is never fetched before load + idle, and never for a scene whose media query
// doesn't match (phones don't download desktop-only scenes).

const observe = vi.fn();
let changeListener: (() => void) | undefined;
let matches = false;

beforeEach(() => {
  observe.mockClear();
  changeListener = undefined;
  matches = false;
  class SpyObserver {
    observe = observe;
    disconnect = () => undefined;
    unobserve = () => undefined;
    takeRecords = () => [];
  }
  vi.stubGlobal("IntersectionObserver", SpyObserver);
  vi.stubGlobal("requestIdleCallback", (cb: () => void) => {
    cb();
    return 1;
  });
  vi.stubGlobal("cancelIdleCallback", () => undefined);
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        get matches() {
          // Only the scene's own query is controlled; reduced motion stays off.
          return query.includes("min-width") ? matches : false;
        },
        media: query,
        addEventListener: (_: string, l: () => void) => {
          if (query.includes("min-width")) changeListener = l;
        },
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
});
afterEach(() => {
  cleanup(); // unmount while the stubs still exist (the setup file's cleanup runs after this hook)
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const scene = vi.fn();

describe("GsapSection loading", () => {
  it("does not observe (so never imports GSAP) while its media query doesn't match", () => {
    render(
      <GsapSection scene={scene} media="(min-width: 1024px)">
        <p>Story</p>
      </GsapSection>,
    );
    expect(observe).not.toHaveBeenCalled();
  });

  it("starts once the media query begins to match (e.g. a tablet rotated)", () => {
    render(
      <GsapSection scene={scene} media="(min-width: 1024px)">
        <p>Story</p>
      </GsapSection>,
    );
    matches = true;
    changeListener?.();
    expect(observe).toHaveBeenCalledTimes(1);
  });

  it("without a media query, starts after load + idle", () => {
    render(
      <GsapSection scene={scene}>
        <p>Story</p>
      </GsapSection>,
    );
    // jsdom's document is already "complete" → the idle callback ran → the section is observed.
    expect(observe).toHaveBeenCalledTimes(1);
  });
});
