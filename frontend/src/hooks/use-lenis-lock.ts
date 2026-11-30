"use client";

import { useLenis } from "lenis/react";
import { useEffect } from "react";

/** Stop smooth scrolling while a dialog/sheet is open so the page behind doesn't move. */
export function useLenisLock(locked: boolean): void {
  const lenis = useLenis();
  useEffect(() => {
    if (!lenis || !locked) return;
    lenis.stop();
    return () => {
      lenis.start();
    };
  }, [lenis, locked]);
}
