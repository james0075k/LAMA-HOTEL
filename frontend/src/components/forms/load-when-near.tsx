"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Renders `children` only once this block comes within ~1.5 screens of the viewport.
 * For heavy, below-the-fold interactive blocks (enquiry forms: React Hook Form + Zod + Radix Select ≈ 110 KB gz) whose
 * JS should not compete with LCP and hydration. Pair the children with `next/dynamic({ ssr: false })` so their code is
 * only fetched at that moment.
 *
 * `reserveClassName` MUST reserve the rendered height per breakpoint (measured) so nothing shifts when it mounts.
 * No content for search engines lives here — forms only.
 */
export function LoadWhenNear({
  children,
  reserveClassName,
  label,
}: {
  children: ReactNode;
  reserveClassName: string;
  /** Announced while the block is still a placeholder (e.g. "Loading the form…"). */
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          setNear(true);
        }
      },
      { rootMargin: "150% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
    };
  }, [near]);

  return (
    <div ref={ref} className={reserveClassName} aria-busy={!near || undefined}>
      {near ? children : <p className={cn("sr-only")}>{label}</p>}
    </div>
  );
}
