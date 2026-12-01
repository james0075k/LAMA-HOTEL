"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getLenis, subscribeLenis } from "@/components/motion/lenis-ticker";

/**
 * Stop smooth scrolling while a dialog/sheet is open so the page behind doesn't move.
 * Reads Lenis from the ticker store, not lenis/react, so dialogs don't pull Lenis into the first-load bundle.
 */
export function useLenisLock(locked: boolean): void {
  const lenis = useSyncExternalStore(subscribeLenis, getLenis, () => undefined);
  useEffect(() => {
    if (!lenis || !locked) return;
    lenis.stop();
    return () => {
      lenis.start();
    };
  }, [lenis, locked]);
}
