"use client";

/*
 * Hover-animated icons driven by CSS transitions instead of Motion: same API as the Motion icons in ./index.
 * These two live in the site header (every page), so they must cost zero animation-library bytes.
 * Single-property transforms on the compositor; static with reduced motion (hook honours the styleguide override,
 * and the global reduced-motion CSS rule covers the rest).
 */
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";
import { Svg, type AnimatedIconProps } from "./svg";

// --duration-menu + --ease-steep: same timing as the Motion icons (duration.menu, ease.steep).
const transition = "transition-transform duration-(--duration-menu) ease-(--ease-steep)";
// SVG children rotate around their own centre, like Motion's originX/originY 50%.
const ownCentre = "[transform-box:fill-box] origin-center";

/** Primary CTAs: the arrow nudges forward. */
export function ArrowRightIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  return (
    <Svg size={size} className={className}>
      <g className={cn(transition, active && !reduce && "translate-x-[3px]")}>
        <path d="M5 12h14" />
        <path d="m12 5 7 7-7 7" />
      </g>
    </Svg>
  );
}

/** Mobile menu: three lines settle into an X when open. */
export function MenuIcon({ active = false, size, className }: AnimatedIconProps) {
  const reduce = usePrefersReducedMotion();
  const tr = reduce ? undefined : transition;
  return (
    <Svg size={size} className={className}>
      <path d="M4 6h16" className={cn(ownCentre, tr, active && "translate-y-[6px] rotate-45")} />
      <path
        d="M4 12h16"
        className={cn(!reduce && "transition-opacity duration-(--duration-menu)", active && "opacity-0")}
      />
      <path d="M4 18h16" className={cn(ownCentre, tr, active && "-translate-y-[6px] -rotate-45")} />
    </Svg>
  );
}
