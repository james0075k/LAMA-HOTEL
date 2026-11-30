import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// TODO(Phase 4): Home — hero, rooms teaser, tea story, experiences, reviews. See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="home" />;
}
