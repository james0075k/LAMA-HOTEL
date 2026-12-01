import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Horizontally scrollable area (wide tables on phones). WCAG 2.1.1: keyboard users must be able to scroll it,
 * so it is a focusable, labelled region (axe: scrollable-region-focusable).
 */
export function ScrollRegion({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      data-lenis-prevent
      className={cn("rounded-card border-hairline bg-surface overflow-x-auto border", className)}
    >
      {children}
    </div>
  );
}
