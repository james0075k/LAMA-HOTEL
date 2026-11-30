"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

/** Lets /styleguide preview reduced motion without changing the OS setting. null = follow the OS. */
export const ReducedMotionOverride = createContext<boolean | null>(null);

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => {
    mql.removeEventListener("change", onChange);
  };
}

/**
 * True when the visitor asked for reduced motion. Live: reacts if the OS setting changes.
 * Server render assumes motion is allowed; components must render identical content either way.
 */
export function usePrefersReducedMotion(): boolean {
  const override = useContext(ReducedMotionOverride);
  const os = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  return override ?? os;
}
