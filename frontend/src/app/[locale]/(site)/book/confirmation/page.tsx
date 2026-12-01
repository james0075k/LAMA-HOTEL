import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { BookMessages } from "@/components/booking/book-messages";
import { BookingConfirmation } from "@/components/booking/booking-confirmation";
import { PageHeader } from "@/components/sections/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api/server";
import { whatsappHref } from "@/lib/contact";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "book.confirmation" });
  return pageMetadata({
    locale,
    path: "/book/confirmation",
    title: t("metaTitle"),
    description: t("pendingIntro"),
    noindex: true,
  });
}

/** Where every gateway return lands (after the API has verified the payment server-to-server). */
export default async function ConfirmationPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("book.confirmation");
  const settings = await api.settings();
  return (
    <>
      <PageHeader title={t("metaTitle")} intro={t("pendingIntro")} />
      <div className="container-site pb-24">
        <BookMessages>
          <Suspense fallback={<Skeleton className="h-96" />}>
            <BookingConfirmation whatsapp={whatsappHref(settings?.hotel.whatsapp)} />
          </Suspense>
        </BookMessages>
      </div>
    </>
  );
}
