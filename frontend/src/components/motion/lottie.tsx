"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

// The player (~WASM renderer) is never in the initial bundle.
const DotLottieReact = dynamic(() => import("@lottiefiles/dotlottie-react").then((mod) => mod.DotLottieReact), {
  ssr: false,
});

interface LottieProps {
  /** .lottie file (≤ 40 KB), e.g. /lottie/tea-steam.lottie */
  src: string;
  /** Describes the illustration. Pass "" for purely decorative animations. */
  label: string;
  loop?: boolean;
  className?: string;
}

/**
 * dotLottie micro-animation (tea steam, booking success). Loads when near the viewport, plays once by default.
 * Reduced motion: shows the first frame without playing.
 */
export function Lottie({ src, label, loop = false, className }: LottieProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const reduce = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn("aspect-square", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {near && <DotLottieReact src={src} autoplay={!reduce} loop={loop && !reduce} />}
    </div>
  );
}
