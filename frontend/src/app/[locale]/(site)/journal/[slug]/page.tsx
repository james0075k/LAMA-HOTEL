import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// TODO(Phase 7): Journal article. See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="journalPost" />;
}
