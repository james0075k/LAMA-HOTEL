"use client";

import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Sheet, SheetClose } from "@/components/ui/sheet";
import { Link, usePathname } from "@/i18n/navigation";
import { LanguageSwitch } from "./language-switch";
import { primaryNav, secondaryNav } from "./nav-items";

/**
 * The full-height menu sheet for < 1024px. Loaded on demand by MobileNav (keeps Radix Dialog out of the first-load
 * bundle). Lenis stops while open (Sheet). Closes on navigation.
 */
export default function MobileNavSheet({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <Sheet
      side="end"
      title={t("menu")}
      hideTitle
      open={open}
      onOpenChange={onOpenChange}
      returnFocusRef={returnFocusRef}
    >
      <nav aria-label={t("primary")} className="flex h-full flex-col">
        <ul className="flex flex-col">
          {primaryNav.map((item) => (
            <li key={item.key}>
              <SheetClose asChild>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  className="font-display text-h3 text-tea-shade aria-[current=page]:text-terrace flex min-h-14 items-center"
                >
                  {t(item.key)}
                </Link>
              </SheetClose>
            </li>
          ))}
        </ul>
        <ul className="border-hairline mt-6 grid grid-cols-2 gap-x-4 border-t pt-6">
          {secondaryNav.map((item) => (
            <li key={item.key}>
              <SheetClose asChild>
                <Link href={item.href} className="text-cloud-slate hover:text-tea-shade flex min-h-11 items-center">
                  {t(item.key)}
                </Link>
              </SheetClose>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-4 pt-8">
          <LanguageSwitch className="text-tea-shade -ms-3" />
          <SheetClose asChild>
            <Link href="/book" className={buttonVariants({ variant: "primary" })}>
              {t("checkRates")}
            </Link>
          </SheetClose>
        </div>
      </nav>
    </Sheet>
  );
}
