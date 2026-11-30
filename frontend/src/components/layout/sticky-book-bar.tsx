"use client";

import { AnimatePresence, m } from "motion/react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { useScrolledPast } from "@/hooks/use-scrolled-past";
import { Link, usePathname } from "@/i18n/navigation";
import { ease } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Mobile-only bottom bar with the one action that matters: "Check rates".
 * Appears after the first screen, hidden inside the booking flow. Deep tea glass so it reads on photos and on mist.
 */
export function StickyBookBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const past = useScrolledPast(480);
  const hidden = pathname.startsWith("/book") || pathname.startsWith("/my-booking");

  return (
    <AnimatePresence>
      {past && !hidden && (
        <m.div
          key="book-bar"
          initial={{ y: "110%" }}
          animate={{ y: 0 }}
          exit={{ y: "110%" }}
          transition={{ duration: 0.35, ease: ease.mist }}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 md:hidden"
        >
          <div className="glass rounded-glass on-photo flex items-center justify-between gap-3 py-2 ps-5 pe-2 [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]">
            <p className="text-sm leading-tight">{t("bookBarText")}</p>
            <Link href="/book" className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
              {t("checkRates")}
            </Link>
          </div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
