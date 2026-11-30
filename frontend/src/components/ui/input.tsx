import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const fieldControlClasses = cn(
  "h-12 w-full rounded-input border border-hairline-strong bg-surface px-4 text-body text-ink",
  "placeholder:text-cloud-slate transition-[border-color] duration-150",
  "hover:border-terrace focus-visible:border-tea-shade",
  "aria-invalid:border-rhododendron disabled:cursor-not-allowed disabled:opacity-60",
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, type, ...props },
  ref,
) {
  return <input ref={ref} type={type ?? "text"} className={cn(fieldControlClasses, className)} {...props} />;
});
