import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { ContactLinks } from "@/components/sections/contact-links";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { Accordion } from "@/components/ui/accordion";
import { api } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqPageSchema } from "@/lib/seo/schema";

const KNOWN = ["stay", "rooms", "dining", "tea", "experiences", "getting-here", "policies"] as const;

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "faq" });
  return pageMetadata({ locale, path: "/faq", title: p("faq"), description: t("metaDescription") });
}

export default async function FaqPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("faq");
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  const [faqs, settings] = await Promise.all([api.faqs(locale), api.settings()]);
  const groups = new Map<string, NonNullable<typeof faqs>["data"]>();
  for (const f of faqs?.data ?? []) groups.set(f.category, [...(groups.get(f.category) ?? []), f]);
  const label = (cat: string) =>
    (KNOWN as readonly string[]).includes(cat)
      ? t(`categories.${cat as (typeof KNOWN)[number]}`)
      : t("categories.other");

  return (
    <>
      <JsonLd data={faqPageSchema(faqs?.data ?? [])} />
      <PageHeader
        title={p("faq")}
        intro={t("intro")}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p("faq") }] }}
      />
      <div className="container-site flex flex-col gap-14 pb-(--section-y)">
        {!faqs ? (
          <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
        ) : faqs.data.length === 0 ? (
          <EmptyState>{t("empty")}</EmptyState>
        ) : (
          [...groups.entries()].map(([cat, list]) => (
            <section key={cat} aria-labelledby={`faq-${cat}`}>
              <h2 id={`faq-${cat}`} className="text-h3 mb-4">
                {label(cat)}
              </h2>
              <Accordion
                headingLevel={3}
                items={list.map((f) => ({ id: f.id, question: f.question, answer: f.answer }))}
              />
            </section>
          ))
        )}
        <ContactLinks hotel={settings?.hotel ?? null} />
      </div>
      <RelatedLinks pages={["gettingHere", "rooms", "experiences", "contact"]} />
    </>
  );
}
