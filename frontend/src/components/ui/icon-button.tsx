import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const iconButtonVariants = cva(
  [
    "inline-flex size-11 shrink-0 items-center justify-center rounded-full",
    "transition-[background-color,color,transform] duration-150 ease-(--ease-steep) active:scale-95",
    "disabled:pointer-events-none disabled:opacity-40",
  ],
  {
    variants: {
      variant: {
        outline: "border border-hairline-strong bg-surface text-tea-shade hover:bg-wash",
        ghost: "text-tea-shade hover:bg-wash",
        glass: "glass text-on-photo [--glass-bg:var(--glass-dark-bg)] [--glass-border:var(--glass-dark-border)]",
        solid: "bg-tea-shade text-mist hover:bg-terrace",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);

export interface IconButtonProps
  extends
    Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label">,
    VariantProps<typeof iconButtonVariants> {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  icon?: LucideIcon;
  /** Custom (e.g. animated) icon instead of `icon`. */
  children?: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon: Icon, children, variant, className, type, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      aria-label={label}
      title={label}
      className={cn(iconButtonVariants({ variant }), className)}
      {...props}
    >
      {children ?? (Icon ? <Icon aria-hidden className="size-5" strokeWidth={1.5} /> : null)}
    </button>
  );
});
