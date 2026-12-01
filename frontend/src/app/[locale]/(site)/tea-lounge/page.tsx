import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { ExperienceGrid } from "@/components/sections/grids";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "teaLounge" });
  return pageMetadata({ locale, path: "/tea-lounge", title: p("teaLounge"), description: t("metaDescription") });
}

export default async function TeaLoungePage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("teaLounge");
  const p = await getTranslations("pages");
  const ex = await getTranslations("experiences");
  const [content, tea, settings] = await Promise.all([
    api.content("tea-lounge", locale),
    api.experiences(locale, "TEA"),
    api.settings(),
  ]);

  return (
    <>
      <PageHeader
        title={block(content, "intro.title", p("teaLounge"))}
        intro={block(content, "intro.body", t("intro"))}
        image={placeholder("tea", p("teaLounge"))}
      />
      <div className="container-site section-y flex flex-col gap-16">
        <AnswerBlock
          id="tea-season"
          question={t("seasonTitle")}
          answer={block(content, "season.body", t("seasonBody"))}
        />
        <section aria-labelledby="tea-experiences">
          <h2 id="tea-experiences" className="text-h2 mb-8">
            {t("experiencesTitle")}
          </h2>
          {!tea ? (
            <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
          ) : tea.data.length === 0 ? (
            <EmptyState>{ex("empty")}</EmptyState>
          ) : (
            <ExperienceGrid experiences={tea.data} />
          )}
        </section>
      </div>
      <RelatedLinks pages={["experiences", "magicOfIlam", "dining", "rooms"]} />
    </>
  );
}
