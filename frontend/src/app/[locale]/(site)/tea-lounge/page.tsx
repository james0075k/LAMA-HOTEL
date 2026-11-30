import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// TODO(Phase 4): Tea lounge, tea tasting experience, masterclass. See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="teaLounge" />;
}
