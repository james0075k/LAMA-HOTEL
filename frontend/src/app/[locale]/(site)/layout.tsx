import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { StickyBookBar } from "@/components/layout/sticky-book-bar";
import { SiteProviders } from "@/components/motion/site-providers";
import { CurrencyProvider } from "@/components/ui/currency";
import { asLocale, type LocaleParams } from "@/lib/locale";

/** Public site chrome: smooth scroll + motion providers, header, footer, mobile book bar. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: LocaleParams }) {
  // Layouts render in parallel with pages: set the locale here too, so nothing falls back to reading headers.
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  return (
    <SiteProviders>
      <CurrencyProvider>
        <Header />
        <main id="main">{children}</main>
        <Footer locale={locale} />
        <StickyBookBar />
      </CurrencyProvider>
    </SiteProviders>
  );
}
