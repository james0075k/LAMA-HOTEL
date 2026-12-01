"use client";

import type Lenis from "lenis";

/**
 * One animation loop for smooth scroll, always.
 * - Pages without GSAP: a plain requestAnimationFrame loop drives Lenis (no GSAP bytes shipped).
 * - When a GSAP section mounts it hands Lenis to gsap.ticker (one loop, ScrollTrigger in sync), and hands it back on unmount.
 */
interface GsapTicker {
  add: (cb: (time: number) => void) => void;
  remove: (cb: (time: number) => void) => void;
  lagSmoothing: (threshold: number) => void;
}

let lenis: Lenis | undefined;
let rafId: number | undefined;
let gsapTicker: GsapTicker | undefined;
let gsapUsers = 0;
/** Scroll listeners from GSAP scenes. Kept here because Lenis loads after idle and may arrive after a scene mounts. */
const scrollListeners = new Set<() => void>();
const storeListeners = new Set<() => void>();

function notify(): void {
  for (const l of storeListeners) l();
}

/** The live Lenis instance (undefined before it loads, with reduced motion, or after teardown). */
export function getLenis(): Lenis | undefined {
  return lenis;
}

/** useSyncExternalStore subscription for getLenis(). */
export function subscribeLenis(onChange: () => void): () => void {
  storeListeners.add(onChange);
  return () => {
    storeListeners.delete(onChange);
  };
}

const rafLoop = (time: number): void => {
  lenis?.raf(time);
  rafId = requestAnimationFrame(rafLoop);
};
const gsapTick = (seconds: number): void => {
  lenis?.raf(seconds * 1000);
};

function startRaf(): void {
  if (rafId === undefined && !gsapTicker) rafId = requestAnimationFrame(rafLoop);
}
function stopRaf(): void {
  if (rafId !== undefined) cancelAnimationFrame(rafId);
  rafId = undefined;
}

export function attachLenis(instance: Lenis): () => void {
  lenis = instance;
  for (const l of scrollListeners) instance.on("scroll", l);
  startRaf();
  notify();
  return () => {
    for (const l of scrollListeners) instance.off("scroll", l);
    stopRaf();
    lenis = undefined;
    notify();
  };
}

/** Called by GSAP sections. Returns a detach function (reference-counted for several sections on one page). */
export function attachGsapTicker(ticker: GsapTicker, onScroll: () => void): () => void {
  gsapUsers += 1;
  if (!gsapTicker) {
    stopRaf();
    gsapTicker = ticker;
    ticker.add(gsapTick);
    ticker.lagSmoothing(0);
  }
  scrollListeners.add(onScroll);
  lenis?.on("scroll", onScroll);
  return () => {
    scrollListeners.delete(onScroll);
    lenis?.off("scroll", onScroll);
    gsapUsers -= 1;
    if (gsapUsers === 0 && gsapTicker) {
      gsapTicker.remove(gsapTick);
      gsapTicker = undefined;
      startRaf();
    }
  };
}

/** Test helper. */
export function tickerState(): { raf: boolean; gsap: boolean; users: number } {
  return { raf: rafId !== undefined, gsap: Boolean(gsapTicker), users: gsapUsers };
}
