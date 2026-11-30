import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const sizes = { 16: "size-4", 20: "size-5", 24: "size-6", 32: "size-8" } as const;
export type IconSize = keyof typeof sizes;

type IconProps = {
  icon: LucideIcon;
  size?: IconSize;
  className?: string;
} & (
  | { /** Meaningful icon with no visible text next to it. */ label: string }
  | { /** Decorative: a visible label sits next to it. */ label?: undefined }
);

/** One icon language: Lucide, 1.5px stroke, token sizes, currentColor. */
export function Icon({ icon: Glyph, size = 20, label, className }: IconProps) {
  return (
    <Glyph
      strokeWidth={1.5}
      className={cn(sizes[size], "shrink-0", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
