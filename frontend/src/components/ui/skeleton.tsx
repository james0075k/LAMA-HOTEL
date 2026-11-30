import { cn } from "@/lib/utils";

/** Loading placeholder. Purely decorative; pair with an aria-busy region or visually hidden "Loading" text. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("rounded-card bg-hairline animate-pulse", className)} />;
}
