"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";
import { whenIdle } from "@/lib/when-idle";
import { attachGsapTicker } from "./lenis-ticker";

import type * as GsapRuntime from "./gsap-runtime";

type Runtime = typeof GsapRuntime;

export interface GsapSceneContext {
  gsap: Runtime["gsap"];
  ScrollTrigger: Runtime["ScrollTrigger"];
  /** The section element — query inside it only. */
  root: HTMLElement;
  /** gsap.matchMedia for desktop vs mobile timelines. Reduced motion never reaches the scene. */
  mm: ReturnType<Runtime["gsap"]["matchMedia"]>;
}

interface GsapSectionProps {
  /** Builds the timeline. Everything created here is reverted on unmount/route change. */
  scene: (ctx: GsapSceneContext) => void;
  children: ReactNode;
  className?: string;
  as?: "section" | "div";
  /**
   * Media query the scene needs (e.g. "(min-width: 1024px)" for a desktop-only pin). GSAP is not even downloaded
   * while it doesn't match — phones never pay for a desktop scene. Starts later if it begins to match (rotation).
   */
  media?: string;
  "aria-labelledby"?: string;
}

/**
 * Wrapper for the 2–3 scroll stories (hero, Magic of Ilam, gallery reveal).
 * - Children render on the server as normal content (readable top-to-bottom with JS off or reduced motion).
 * - GSAP + ScrollTrigger load lazily when the section is near the viewport, and never before the page's load event +
 *   idle: a hero scene would otherwise download and run GSAP during hydration (TBT) even though its content is
 *   already visible from the server HTML.
 * - gsap.context() reverts every tween/ScrollTrigger on unmount (what useGSAP does internally).
 * - Lenis is handed to gsap.ticker while the scene lives: one RAF loop, ScrollTrigger in sync.
 */
export function GsapSection({ scene, children, className, as: Tag = "section", media, ...aria }: GsapSectionProps) {
  const ref = useRef<HTMLElement>(null);
  const reduce = usePrefersReducedMotion();
  const sceneRef = useRef(scene);
  sceneRef.current = scene;

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        void import("./gsap-runtime").then(({ gsap, ScrollTrigger }) => {
          if (cancelled) return;
          const detachTicker = attachGsapTicker(gsap.ticker, () => {
            ScrollTrigger.update();
          });
          const mm = gsap.matchMedia();
          const ctx = gsap.context(() => {
            mm.add("(prefers-reduced-motion: no-preference)", () => {
              sceneRef.current({ gsap, ScrollTrigger, root: el, mm });
            });
          }, el);
          // Fonts/images change layout → recompute trigger positions once they settle.
          void document.fonts.ready.then(() => {
            ScrollTrigger.refresh();
          });
          cleanup = () => {
            ctx.revert();
            mm.revert();
            detachTicker();
          };
        });
      },
      { rootMargin: "50% 0px" },
    );
    let cancelIdle: (() => void) | undefined;
    const start = () => {
      cancelIdle ??= whenIdle(() => {
        io.observe(el);
      });
    };
    const mql = media ? window.matchMedia(media) : undefined;
    const onMediaChange = () => {
      if (mql?.matches) start();
    };
    if (!mql || mql.matches) start();
    else mql.addEventListener("change", onMediaChange);

    return () => {
      cancelled = true;
      mql?.removeEventListener("change", onMediaChange);
      cancelIdle?.();
      io.disconnect();
      cleanup?.();
    };
  }, [reduce, media]);

  return (
    <Tag ref={ref as React.RefObject<HTMLElement & HTMLDivElement>} className={cn("relative", className)} {...aria}>
      {children}
    </Tag>
  );
}
