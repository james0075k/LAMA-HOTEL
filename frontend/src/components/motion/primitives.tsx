"use client";

import { animate, m, useInView, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { duration, ease, mistIn } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * MistReveal — content drifts out of the fog once when it enters the viewport.
 * Use for ONE moment per section at most (never fade-up every section). Content is in the DOM from the start
 * (SEO + screen readers); reduced motion renders it static.
 */
export function MistReveal({
  children,
  delay = 0,
  className,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article";
}) {
  const reduce = usePrefersReducedMotion();
  const Tag = m[as];
  // Same element type in both modes: swapping elements after hydration would remount the content.
  // Reduced motion: start visible when known at mount, otherwise appear instantly (duration 0).
  return (
    <Tag
      data-mist=""
      className={className}
      initial={reduce ? false : "hidden"}
      {...(reduce
        ? { animate: "visible" }
        : { whileInView: "visible", viewport: { once: true, margin: "0px 0px -10% 0px" } })}
      variants={mistIn}
      transition={reduce ? { duration: 0 } : { duration: duration.sheet * 1.6, ease: ease.mist, delay }}
    >
      {children}
    </Tag>
  );
}

/**
 * Drift — a slow, endless sideways drift for fog layers (CSS keyframes, transform only → compositor thread).
 * Decorative only: always aria-hidden. Static with reduced motion (global CSS rule).
 */
export function Drift({
  children,
  seconds = 40,
  reverse = false,
  className,
}: {
  children?: ReactNode;
  seconds?: number;
  reverse?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none will-change-transform", className)}
      style={{
        animation: `drift ${String(seconds)}s var(--ease-steep) infinite alternate${reverse ? " reverse" : ""}`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * NumberRoll — prices/totals roll to the new value when it changes (Motion value, no re-render per frame).
 * `format` turns the number into display text (e.g. formatNPR). Screen readers get the final value only.
 */
export function NumberRoll({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const reduce = usePrefersReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (n) => format(Math.round(n)));
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref);

  useEffect(() => {
    if (reduce || !inView) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.6, ease: ease.mist });
    return () => {
      controls.stop();
    };
  }, [value, reduce, inView, mv]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      <m.span aria-hidden>{text}</m.span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** Set after the first page mounts; later template re-mounts are client-side navigations. */
let hasNavigated = false;

/**
 * PageTransition — 200 ms mist crossfade on route change (used from app/[locale]/(site)/template.tsx,
 * which re-mounts per navigation). Enter-only: the App Router has no stable exit hook.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = usePrefersReducedMotion();
  // First load: server HTML must be visible as-is (no JS needed, LCP not gated on hydration) → no enter animation.
  // Later mounts are client navigations → mist crossfade. Server and hydration both see `false`, so no mismatch.
  const [animateIn] = useState(() => hasNavigated);
  useEffect(() => {
    hasNavigated = true;
  }, []);
  // Always the same wrapper: switching to a fragment after hydration would remount the entire page.
  return (
    <m.div
      initial={reduce || !animateIn ? false : { opacity: 0, filter: "blur(4px)" }}
      animate={{ opacity: 1, filter: "blur(0px)" }}
      transition={reduce ? { duration: 0 } : { duration: 0.2, ease: ease.mist }}
    >
      {children}
    </m.div>
  );
}
