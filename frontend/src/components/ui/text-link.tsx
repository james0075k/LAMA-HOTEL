import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Inline/standalone text link. Locale-aware for internal hrefs; use a plain <a> for external ones. */
export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        "text-tea-shade decoration-hairline-strong hover:decoration-first-flush font-medium underline decoration-1 underline-offset-4",
        "transition-[text-decoration-color] duration-150",
        className,
      )}
      {...props}
    />
  );
}
