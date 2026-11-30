"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Switches EN ⇄ NE on the same page. The link text is in the target language (with its own lang). */
export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("nav");
  const target = locale === "ne" ? "en" : "ne";
  return (
    <Link
      href={pathname}
      locale={target}
      lang={target}
      hrefLang={target}
      aria-label={t("switchLanguage")}
      className={cn(
        "inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium underline-offset-4 hover:underline",
        className,
      )}
    >
      {target === "ne" ? "नेपाली" : "English"}
    </Link>
  );
}
