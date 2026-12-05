import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap select-none",
    "transition-[background-color,color,border-color,transform,box-shadow] duration-150 ease-(--ease-steep)",
    "active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress",
  ],
  {
    variants: {
      variant: {
        /** Gold fill + ink text. Conversion actions only: "Check rates", "Reserve this room". */
        primary: "bg-first-flush text-on-gold hover:bg-first-flush-deep",
        /** Deep tea fill for strong secondary actions on light backgrounds. */
        solid: "bg-tea-shade text-mist hover:bg-terrace",
        /** Outline on light backgrounds. */
        secondary: "border border-terrace text-tea-shade hover:bg-wash",
        /** Text-only; underline appears on hover/focus. */
        ghost: "text-tea-shade underline-offset-4 decoration-1 hover:underline",
        /** Over photography only (inside a hero / glass context). */
        glass: "glass text-on-photo [--glass-bg:var(--glass-light-bg)] hover:[--glass-bg:var(--glass-tea-bg)]",
      },
      size: {
        sm: "h-11 px-4 text-sm", // 44px: still a full touch target
        md: "h-12 px-6 text-body",
        lg: "h-14 px-8 text-lead",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a Link) with button styles. */
  asChild?: boolean;
  /** Shows a spinner, disables the button and sets aria-busy. */
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, loading = false, disabled, children, type, ...props },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot ref={ref} className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={disabled ?? loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <LoaderCircle aria-hidden className="size-4 animate-spin" strokeWidth={1.5} />}
      {children}
    </button>
  );
});
