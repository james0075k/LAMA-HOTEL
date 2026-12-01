"use client";

import { LazyMotion, MotionConfig } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useState, type ReactNode } from "react";
import { spring } from "@/lib/motion";
import { afterIdleOrInteraction } from "@/lib/when-idle";
import { DeferredLenis } from "./deferred-lenis";

// Toasts are only ever shown after an interaction → Sonner is not in the first-load bundle.
const Toaster = dynamic(() => import("@/components/ui/toast").then((m) => m.Toaster), { ssr: false });

/** Motion's animation engine (domAnimation, ~22 KB gz): after idle or the first interaction, never during load. */
const loadFeatures = () =>
  new Promise<void>((resolve) => {
    afterIdleOrInteraction(resolve);
  }).then(() => import("./motion-features").then((m) => m.default));

/** Mounts the toaster after idle or on the first interaction, so it is in place before any toast can fire. */
function LazyToaster() {
  const [ready, setReady] = useState(false);
  useEffect(
    () =>
      afterIdleOrInteraction(() => {
        setReady(true);
      }),
    [],
  );
  return ready ? <Toaster /> : null;
}

/**
 * Public-site providers: Motion (LazyMotion strict → use `m.*` only; `m` elements render their initial state until
 * the engine arrives), reduced-motion aware config, Lenis smooth scroll (after idle, never with reduced motion),
 * toasts (lazy).
 *
 * Performance (Phase 7): nothing here is on the critical path to first paint — see docs/SEO_GEO_AEO.md "Performance".
 */
export function SiteProviders({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={spring}>
      <LazyMotion features={loadFeatures} strict>
        <DeferredLenis />
        {children}
        <LazyToaster />
      </LazyMotion>
    </MotionConfig>
  );
}
