import type { LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const base =
  "inline-flex min-h-9 items-center gap-1.5 rounded-input border px-3 py-1.5 text-sm transition-[background-color,color,border-color] duration-150";

interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> {
  /** Toggle chip (filters): renders a button with aria-pressed. */
  pressed: boolean;
  icon?: LucideIcon;
}

/** Filter/toggle chip. Inactive: hairline on surface. Active: tea fill. */
export function Chip({ pressed, icon: Icon, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        base,
        "min-h-11", // 44px tap target
        pressed
          ? "bg-tea-shade text-mist border-transparent"
          : "bg-surface text-cloud-slate border-hairline hover:border-terrace hover:text-tea-shade",
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden className="size-4" strokeWidth={1.5} />}
      {children}
    </button>
  );
}

/** Static chip (amenity, tag). Not interactive. */
export function Tag({ icon: Icon, className, children }: { icon?: LucideIcon; className?: string; children: string }) {
  return (
    <span className={cn(base, "bg-surface text-cloud-slate border-hairline", className)}>
      {Icon && <Icon aria-hidden className="text-terrace size-4" strokeWidth={1.5} />}
      {children}
    </span>
  );
}
