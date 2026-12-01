"use client";

import { ReactLenis, useLenis } from "lenis/react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { useEffect, useMemo, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { spring } from "@/lib/motion";
import { attachLenis } from "./lenis-ticker";

/** Hands the Lenis instance to the single animation loop once ReactLenis has created it. */
function LenisLoop() {
  const lenis = useLenis();
  useEffect(() => (lenis ? attachLenis(lenis) : undefined), [lenis]);
  return null;
}

/**
 * Public-site providers: Motion (LazyMotion strict → use `m.*` only), reduced-motion aware config,
 * Lenis smooth scroll, toasts.
 *
 * Lenis stays mounted in both modes; with reduced motion it is configured as plain native scrolling.
 */
export function SiteProviders({ children }: { children: ReactNode }) {
  const reduce = usePrefersReducedMotion();
  const options = useMemo(
    () =>
      reduce
        ? { autoRaf: false, smoothWheel: false, syncTouch: false, lerp: 1 }
        : { autoRaf: false, smoothWheel: true, lerp: 0.1 },
    [reduce],
  );

  return (
    <MotionConfig reducedMotion="user" transition={spring}>
      <LazyMotion features={domAnimation} strict>
        {/*
          Root Lenis is a childless sibling, NOT a wrapper: it sets its context state in an effect on mount, and a
          context change above a still-streaming Suspense boundary (loading.tsx) makes React throw away the server
          HTML and client-render the whole page. useLenis() reads the root store, so consumers still work.
        */}
        <ReactLenis root options={options} />
        <LenisLoop />
        {children}
        <Toaster />
      </LazyMotion>
    </MotionConfig>
  );
}
