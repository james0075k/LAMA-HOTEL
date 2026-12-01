"use client";

import { useEffect } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { whenIdle } from "@/lib/when-idle";
import { attachLenis } from "./lenis-ticker";

/**
 * Smooth scroll (root Lenis), loaded after idle. Native scrolling until then — and always with reduced motion,
 * where Lenis is never downloaded. Renders nothing, so it cannot affect the server HTML or hydration.
 */
export function DeferredLenis() {
  const reduce = usePrefersReducedMotion();
  useEffect(() => {
    if (reduce) return;
    let detach: (() => void) | undefined;
    let destroy: (() => void) | undefined;
    let cancelled = false;
    const cancelIdle = whenIdle(() => {
      void import("lenis").then(({ default: Lenis }) => {
        if (cancelled) return;
        const lenis = new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.1 });
        detach = attachLenis(lenis);
        destroy = () => {
          lenis.destroy();
        };
      });
    });
    return () => {
      cancelled = true;
      cancelIdle();
      detach?.();
      destroy?.();
    };
  }, [reduce]);
  return null;
}
