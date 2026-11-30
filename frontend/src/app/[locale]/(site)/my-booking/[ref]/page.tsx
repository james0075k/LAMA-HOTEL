import { setRequestLocale } from "next-intl/server";
import { PagePlaceholder } from "@/components/layout/page-placeholder";

// TODO(Phase 5): Manage booking (magic link). See docs/ARCHITECTURE.md §2.
export default async function Page({ params }: { params: Promise<{ locale: string; ref: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PagePlaceholder pageKey="myBooking" />;
}
