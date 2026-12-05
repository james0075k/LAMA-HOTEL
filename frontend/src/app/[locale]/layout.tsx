import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { PreviewBanner } from "@/components/layout/preview-banner";
import { routing } from "@/i18n/routing";
import { publicEnv } from "@/lib/env";
import { fontVariables } from "@/lib/fonts";
import { CLIENT_NAMESPACES, pickMessages } from "@/lib/messages";
import { THEME_COLOR, themeScript } from "@/lib/theme";
import "@/styles/globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "site" });
  const indexable = publicEnv.NEXT_PUBLIC_ENV === "production";
  return {
    metadataBase: new URL(publicEnv.NEXT_PUBLIC_SITE_URL),
    title: { default: `${t("name")} — ${t("place")}`, template: `%s · ${t("name")}` },
    description: t("tagline"),
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

// Browser bar colour = --color-mist per theme (lib/theme.ts). The toggle updates these tags for a manual choice.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("site");
  // Only what client components translate goes into the HTML/JS payload (all ~470 strings would bloat every page).
  const clientMessages = pickMessages(await getMessages(), CLIENT_NAMESPACES);

  return (
    // suppressHydrationWarning: the theme script sets data-theme + color-scheme on <html> before React hydrates.
    // It applies to this element's attributes only, never to its children.
    <html lang={locale} className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Before first paint: no white flash for dark-mode visitors. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {/* Without JS, content revealed by Motion (MistReveal) must still be visible. */}
        <noscript>
          <style>{"[data-mist]{opacity:1!important;transform:none!important;filter:none!important}"}</style>
        </noscript>
      </head>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="focus:bg-mist focus:text-tea-shade sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2"
        >
          {t("skipToContent")}
        </a>
        <NextIntlClientProvider messages={clientMessages}>
          <PreviewBanner />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
