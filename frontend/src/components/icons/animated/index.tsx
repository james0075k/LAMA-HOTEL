"use client";

/*
 * Hover-animated icons, written in the lucide-animated pattern (Lucide geometry, Motion `m.*` paths, MIT-compatible).
 * Use ONLY on: nav items, primary CTAs, amenity chips on hover, copy/share buttons, success states (DESIGN_SYSTEM §6).
 * `active` comes from the parent (useHoverActive). Reduced motion → static Lucide geometry.
 */
import { m, type Variants } from "motion/react";
import type { ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface AnimatedIconProps {
  active?: boolean;
  size?: 16 | 20 | 24 | 32;
  className?: string;
}

function Svg({ size = 20, className, children }: { size?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("shrink-0 overflow-visible", className)}
    >
      {children}
    </svg>
  );
}

const t = { duration: duration.menu, ease: ease.steep };

/** Primary CTAs: the arrow nudges forward. */
export function ArrowRightIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <Svg size={size} className={className}>
      <m.g animate={{ x: active && !reduce ? 3 : 0 }} transition={t}>
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </m.g>
    </Svg>
  );
}

/** Mobile menu: three lines settle into an X when open. */
export function MenuIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  const tr = reduce ? { duration: 0 } : t;
  return (
    <Svg size={size} className={className}>
      <m.path
        d="M4 6h16"
        animate={active ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
        style={{ originX: "50%", originY: "50%" }}
        transition={tr}
      />
      <m.path d="M4 12h16" animate={{ opacity: active ? 0 : 1 }} transition={tr} />
      <m.path
        d="M4 18h16"
        animate={active ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
        style={{ originX: "50%", originY: "50%" }}
        transition={tr}
      />
    </Svg>
  );
}

/** Copy/share buttons: copy glyph turns into a check once `active` (copied). */
export function CopyCheckIcon({ active = false, size, className }: AnimatedIconProps) {
  return (
    <Svg size={size} className={className}>
      {active ? (
        <m.path d="M20 6 9 17l-5-5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={t} />
      ) : (
        <>
          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </>
      )}
    </Svg>
  );
}

const draw: Variants = {
  idle: { pathLength: 1, opacity: 1 },
  play: { pathLength: [0, 1], opacity: [0, 1], transition: { duration: 0.6, ease: ease.mist } },
};

/** Success states: circle and check draw in once. */
export function SuccessIcon({ active = true, size = 32, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  const state = active && !reduce ? "play" : "idle";
  return (
    <Svg size={size} className={className}>
      <m.circle cx="12" cy="12" r="10" variants={draw} initial="idle" animate={state} />
      <m.path d="m9 12 2 2 4-4" variants={draw} initial="idle" animate={state} />
    </Svg>
  );
}

/** Date fields / "Check rates": calendar rings tilt like a page lifting. */
export function CalendarIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <Svg size={size} className={className}>
      <m.g animate={{ y: active && !reduce ? -1.5 : 0 }} transition={t}>
        <path d="M8 2v4" />
        <path d="M16 2v4" />
      </m.g>
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 10h18" />
    </Svg>
  );
}

/** WhatsApp / contact links: the bubble gives a small, settling nod. */
export function MessageIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <Svg size={size} className={className}>
      <m.path
        d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"
        animate={{ rotate: active && !reduce ? -8 : 0 }}
        style={{ originX: "20%", originY: "90%" }}
        transition={t}
      />
    </Svg>
  );
}

/** Nav: the leaf sways (used on the tea lounge link). */
export function LeafIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <Svg size={size} className={className}>
      <m.g animate={{ rotate: active && !reduce ? 10 : 0 }} style={{ originX: "10%", originY: "90%" }} transition={t}>
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
      </m.g>
    </Svg>
  );
}
