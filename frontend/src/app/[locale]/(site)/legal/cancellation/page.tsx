import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalPage, legalMetadata } from "@/components/sections/legal-page";
import { asLocale, type LocaleParams } from "@/lib/locale";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  return legalMetadata(asLocale((await params).locale), "cancellation");
}

export default async function Page({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  return <LegalPage locale={locale} doc="cancellation" />;
}
