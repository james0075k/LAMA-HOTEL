import type { ElementType, HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const tones = {
  /** Soft mist over darker photos. */
  light: "[--glass-bg:var(--glass-light-bg)] [--glass-border:var(--glass-light-border)]",
  /** Over bright photos. */
  dark: "[--glass-bg:var(--glass-dark-bg)] [--glass-border:var(--glass-dark-border)]",
  /** Deep tea glass — use when the panel carries body text (guarantees contrast). */
  tea: "[--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]",
} as const;

interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  tone?: keyof typeof tones;
  as?: ElementType;
}

/**
 * Glass = mist. ONLY place it over photography or video (never on flat colour), max 3 in view, never nested.
 * Includes @supports and prefers-reduced-transparency fallbacks (see the `glass` utility).
 */
export function GlassPanel({ tone = "tea", as: Tag = "div", className, ...props }: GlassPanelProps) {
  return <Tag className={cn("glass rounded-glass on-photo", tones[tone], className)} {...props} />;
}
