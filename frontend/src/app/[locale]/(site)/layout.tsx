import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { SegmentSlot } from "@/components/layout/segment-slot";
import { StickyBookBar } from "@/components/layout/sticky-book-bar";
import { SiteProviders } from "@/components/motion/site-providers";
import { JsonLd } from "@/components/seo/json-ld";
import { CurrencyProvider } from "@/components/ui/currency";
import { api } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { hotelSchema, organizationSchema } from "@/lib/seo/schema";

/** Public site chrome: smooth scroll + motion providers, header, footer, mobile book bar. */
export default async function SiteLayout({ children, params }: { children: ReactNode; params: LocaleParams }) {
  // Layouts render in parallel with pages: set the locale here too, so nothing falls back to reading headers.
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  // The hotel's facts on every page (SEO_GEO_AEO §3) — all cached loaders; nothing invented when data is missing.
  const [settings, rooms, rating] = await Promise.all([api.settings(), api.rooms(locale), api.reviewSummary()]);
  return (
    <SiteProviders>
      <JsonLd
        data={[
          hotelSchema(settings, locale, {
            rating,
            rooms: rooms?.data ?? null,
            image: "/placeholder/terraces-mist.webp",
          }),
          ...organizationSchema(settings),
        ]}
      />
      <CurrencyProvider>
        <Header />
        <main id="main">
          <SegmentSlot>{children}</SegmentSlot>
        </main>
        <Footer locale={locale} />
        <StickyBookBar />
      </CurrencyProvider>
    </SiteProviders>
  );
}
