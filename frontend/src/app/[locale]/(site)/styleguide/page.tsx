import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { SgComponents } from "@/components/styleguide/sg-components";
import { SgFoundations } from "@/components/styleguide/sg-foundations";
import { SgHero } from "@/components/styleguide/sg-hero";
import { SgMotion } from "@/components/styleguide/sg-motion";
import { publicEnv } from "@/lib/env";
import { CLIENT_NAMESPACES, pickMessages } from "@/lib/messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("styleguide");
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Living design system. Visible on local, preview and staging; 404 on production. */
export default async function StyleguidePage({ params }: { params: Promise<{ locale: string }> }) {
  if (publicEnv.NEXT_PUBLIC_ENV === "production") notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("styleguide");
  const messages = pickMessages(await getMessages(), [...CLIENT_NAMESPACES, "styleguide", "amenities"]);

  return (
    <NextIntlClientProvider messages={messages}>
      <SgHero />
      <div className="container-site section-y">
        <h2 className="text-h1">{t("title")}</h2>
        <p className="text-lead text-cloud-slate measure mt-3">{t("intro")}</p>
        <p className="rounded-input bg-wash text-tea-shade mt-4 w-fit px-3 py-2 text-sm">{t("placeholderNote")}</p>
      </div>
      <SgFoundations />
      <SgComponents />
      <SgMotion />
    </NextIntlClientProvider>
  );
}
