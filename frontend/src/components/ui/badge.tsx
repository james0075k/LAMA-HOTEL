import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-medium", {
  variants: {
    tone: {
      neutral: "bg-wash text-tea-shade",
      gold: "bg-first-flush text-on-gold",
      /** Rare: "Last 2 rooms", sale. */
      alert: "bg-rhododendron text-on-photo",
      /** Over photography. */
      photo:
        "glass text-on-photo [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)] shadow-none",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({
  tone,
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
