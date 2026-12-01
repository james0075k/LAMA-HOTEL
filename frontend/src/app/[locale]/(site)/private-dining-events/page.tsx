import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LazyEnquiryForm } from "@/components/forms/lazy-forms";
import { ContactLinks } from "@/components/sections/contact-links";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "events" });
  return pageMetadata({
    locale,
    path: "/private-dining-events",
    title: p("privateDiningEvents"),
    description: t("metaDescription"),
  });
}

export default async function EventsPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("events");
  const p = await getTranslations("pages");
  const [content, settings] = await Promise.all([api.content("private-dining-events", locale), api.settings()]);

  return (
    <>
      <PageHeader
        title={p("privateDiningEvents")}
        intro={block(content, "intro.body", t("intro"))}
        image={placeholder("dining", p("privateDiningEvents"))}
      />
      <div className="container-site section-y grid gap-16 lg:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col gap-10">
          <AnswerBlock
            id="capacity"
            question={t("capacityTitle")}
            answer={block(content, "capacity.body", t("capacityBody"))}
          />
          <ContactLinks hotel={settings?.hotel ?? null} />
        </div>
        <section aria-labelledby="enquiry" className="rounded-glass border-hairline bg-surface border p-6 md:p-8">
          <h2 id="enquiry" className="text-h3 mb-6">
            {t("formTitle")}
          </h2>
          <LazyEnquiryForm />
        </section>
      </div>
      <RelatedLinks pages={["dining", "rooms", "contact", "faq"]} />
    </>
  );
}
