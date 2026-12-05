"use client";

import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@/components/icons/animated/css-icons";
import { buttonVariants } from "@/components/ui/button";
import { useHoverActive } from "@/hooks/use-hover-active";
import { useScrolledPast } from "@/hooks/use-scrolled-past";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LanguageSwitch } from "./language-switch";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import { overlayRoutes, primaryNav } from "./nav-items";

export function Wordmark({ onPhoto }: { onPhoto: boolean }) {
  const t = useTranslations("site");
  return (
    <Link href="/" className="flex flex-col leading-none" aria-label={t("homeLink")}>
      <span className={cn("font-display text-[1.6rem]", onPhoto ? "text-on-photo" : "text-tea-shade")}>Yolmo</span>
      <span className={cn("text-caption mt-0.5", onPhoto ? "text-on-photo/85" : "text-cloud-slate")}>{t("place")}</span>
    </Link>
  );
}

/**
 * Sticky header. On overlay routes (hero photo underneath) it starts transparent with light text and turns solid
 * mist after 24px of scroll. Elsewhere it is solid from the start. Heroes pull up under it with -mt-(--header-h).
 */
export function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const scrolled = useScrolledPast(24);
  const overlay = overlayRoutes.has(pathname) && !scrolled;
  const cta = useHoverActive();

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-(--header-h) transition-[background-color,border-color,color] duration-450 ease-(--ease-steep)",
        overlay
          ? "on-photo border-b border-transparent bg-transparent"
          : "border-hairline bg-mist/85 text-tea-shade border-b backdrop-blur-lg backdrop-saturate-[1.8]",
      )}
    >
      <div className="container-site flex h-full items-center justify-between gap-6">
        <Wordmark onPhoto={overlay} />

        <nav aria-label={t("primary")} className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {primaryNav.map((item) => {
              const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "relative inline-flex min-h-11 items-center px-3 font-medium",
                      "after:absolute after:inset-x-3 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-250 after:ease-(--ease-steep)",
                      "hover:after:scale-x-100 aria-[current=page]:after:scale-x-100",
                    )}
                  >
                    {t(item.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle onPhoto={overlay} />
          <LanguageSwitch className="hidden sm:inline-flex" />
          <Link
            href="/book"
            className={cn(buttonVariants({ variant: "primary", size: "sm" }), "hidden sm:inline-flex")}
            {...cta.bind}
          >
            {t("checkRates")}
            <ArrowRightIcon active={cta.active} size={16} />
          </Link>
          <MobileNav onPhoto={overlay} />
        </div>
      </div>
    </header>
  );
}
