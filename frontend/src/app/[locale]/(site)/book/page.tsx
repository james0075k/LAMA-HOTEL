import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { BookMessages } from "@/components/booking/book-messages";
import { BookFlow } from "@/components/booking/book-flow";
import { PageHeader } from "@/components/sections/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/server";
import { whatsappHref } from "@/lib/contact";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "book" });
  // The flow depends on query parameters and holds personal data: never indexed.
  return pageMetadata({
    locale,
    path: "/book",
    title: t("metaTitle"),
    description: t("metaDescription"),
    noindex: true,
  });
}

export default async function BookPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("book");
  const settings = await api.settings();
  return (
    <>
      <PageHeader title={t("title")} intro={t("intro")} />
      <div className="container-site pb-24">
        <BookMessages>
          {/* useSearchParams: the flow renders on the client from the URL. */}
          <Suspense fallback={<Skeleton className="h-96" />}>
            <BookFlow whatsapp={whatsappHref(settings?.hotel.whatsapp)} />
          </Suspense>
        </BookMessages>
      </div>
    </>
  );
}
