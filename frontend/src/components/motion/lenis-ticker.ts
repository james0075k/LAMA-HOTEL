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
  startRaf();
  return () => {
    stopRaf();
    lenis = undefined;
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
  lenis?.on("scroll", onScroll);
  return () => {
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
