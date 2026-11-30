import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// TODO(Phase 4): Room detail — gallery, amenities, rates, book CTA. See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="roomDetail" />;
}
