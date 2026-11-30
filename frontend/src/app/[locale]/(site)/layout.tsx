import type { ReactNode } from "react";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { StickyBookBar } from "@/components/layout/sticky-book-bar";
import { SiteProviders } from "@/components/motion/site-providers";
import { CurrencyProvider } from "@/components/ui/price-tag";

/** Public site chrome: smooth scroll + motion providers, header, footer, mobile book bar. */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <SiteProviders>
      <CurrencyProvider>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <StickyBookBar />
      </CurrencyProvider>
    </SiteProviders>
  );
}
