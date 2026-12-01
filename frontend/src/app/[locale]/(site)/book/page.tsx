import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// Not indexed until the real page ships.
export const metadata: Metadata = { robots: { index: false, follow: true } };

// TODO(Phase 5): Booking flow: search → select → details → pay → confirmed. See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="book" />;
}
