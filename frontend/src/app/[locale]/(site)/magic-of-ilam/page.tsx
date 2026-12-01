import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ExperienceGrid } from "@/components/sections/grids";
import { MagicStory } from "@/components/sections/magic-story";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { TextLink } from "@/components/ui/text-link";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "magic" });
  return pageMetadata({ locale, path: "/magic-of-ilam", title: p("magicOfIlam"), description: t("metaDescription") });
}

export default async function MagicPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("magic");
  const h = await getTranslations("home");
  const p = await getTranslations("pages");
  const ex = await getTranslations("experiences");
  const [content, experiences] = await Promise.all([api.content("magic-of-ilam", locale), api.experiences(locale)]);

  return (
    <>
      <PageHeader
        title={p("magicOfIlam")}
        intro={block(content, "intro.body", t("intro"))}
        image={placeholder("terraces", p("magicOfIlam"))}
      />
      {/* The page's one orchestrated motion moment */}
      <MagicStory
        title={block(content, "intro.title", h("magicIntro"))}
        intro={h("thingsIntro")}
        steps={[
          { title: h("magic1Title"), body: h("magic1Body"), image: placeholder("terraces", h("magic1Title")) },
          { title: h("magic2Title"), body: h("magic2Body"), image: placeholder("dining", h("magic2Title")) },
          { title: h("magic3Title"), body: h("magic3Body"), image: placeholder("suite", h("magic3Title")) },
        ]}
      />
      <div className="container-site section-y flex flex-col gap-16">
        <AnswerBlock id="days" question={t("plannerTitle")} answer={t("plannerBody")} />
        {experiences && experiences.data.length > 0 && (
          <section aria-labelledby="things">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 id="things" className="text-h2">
                {ex("title")}
              </h2>
              <TextLink href="/experiences">{h("thingsCta")}</TextLink>
            </div>
            <ExperienceGrid experiences={experiences.data.slice(0, 3)} />
          </section>
        )}
      </div>
      <RelatedLinks pages={["experiences", "gettingHere", "teaLounge", "journal"]} />
    </>
  );
}
