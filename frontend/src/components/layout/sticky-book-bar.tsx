"use client";

import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { useScrolledPast } from "@/hooks/use-scrolled-past";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Mobile-only bottom bar with the one action that matters: "Check rates".
 * Appears after the first screen, hidden inside the booking flow. Deep tea glass so it reads on photos and on mist.
 *
 * CSS transform transition (compositor only, no animation library in the shared bundle). While off-screen it is
 * `inert`: not focusable, not announced.
 */
export function StickyBookBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const past = useScrolledPast(480);
  if (pathname.startsWith("/book") || pathname.startsWith("/my-booking")) return null;

  return (
    <div
      data-state={past ? "shown" : "hidden"}
      inert={!past}
      aria-hidden={!past}
      className={cn(
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 md:hidden",
        "transition-transform duration-350 ease-(--ease-mist)",
        past ? "translate-y-0" : "invisible translate-y-[calc(100%+1.5rem)] transition-[transform,visibility]",
      )}
    >
      <div className="glass rounded-glass on-photo flex items-center justify-between gap-3 py-2 ps-5 pe-2 [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]">
        <p className="text-sm leading-tight">{t("bookBarText")}</p>
        {/* No viewport prefetch: the bar is mounted (off-screen) on every page and /book is a heavy route. */}
        <Link href="/book" prefetch={false} className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
          {t("checkRates")}
        </Link>
      </div>
    </div>
  );
}
