import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NewsletterConfirm } from "@/components/forms/newsletter-confirm";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "newsletter" });
  return pageMetadata({
    locale,
    path: "/newsletter/confirm",
    title: t("confirmTitle"),
    description: t("confirmBody"),
    noindex: true,
  });
}

/** Landing page for the double opt-in email link (?token=…). Confirms client-side via POST (never on a GET crawl). */
export default async function ConfirmPage({ params }: { params: LocaleParams }) {
  setRequestLocale(asLocale((await params).locale));
  return (
    <div className="container-site section-y measure">
      <Suspense>
        <NewsletterConfirm />
      </Suspense>
    </div>
  );
}
