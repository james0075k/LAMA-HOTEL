import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface AnimatedIconProps {
  active?: boolean;
  size?: 16 | 20 | 24 | 32;
  className?: string;
}

export function Svg({ size = 20, className, children }: { size?: number; className?: string; children: ReactNode }) {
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
