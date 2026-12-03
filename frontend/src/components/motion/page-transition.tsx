"use client";

import { useEffect, useState, type ReactNode } from "react";
import { SegmentSlot } from "@/components/layout/segment-slot";

/** Set after the first page mounts; later template re-mounts are client-side navigations. */
let hasNavigated = false;

/**
 * PageTransition — 200 ms mist crossfade on route change (used from app/[locale]/(site)/template.tsx,
 * which re-mounts per navigation). Enter-only: the App Router has no stable exit hook.
 *
 * Pure CSS (keyframes `page-in`): no animation library on the critical path. The global reduced-motion rule
 * shortens it to nothing.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  // First load: server HTML must be visible as-is (no JS needed, LCP not gated on hydration) → no enter animation.
  // Later mounts are client navigations → crossfade. Server and hydration both see `false`, so no mismatch.
  const [animateIn] = useState(() => hasNavigated);
  useEffect(() => {
    hasNavigated = true;
  }, []);
  // Always the same wrapper: switching to a fragment after hydration would remount the entire page.
  // SegmentSlot: the page segment must not be the direct child of a host element (QA bug #3, see segment-slot.tsx).
  return (
    <div className={animateIn ? "animate-[page-in_200ms_var(--ease-mist)]" : undefined}>
      <SegmentSlot>{children}</SegmentSlot>
    </div>
  );
}
