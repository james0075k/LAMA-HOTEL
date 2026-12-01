import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { TextLink } from "@/components/ui/text-link";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "about" });
  return pageMetadata({ locale, path: "/about", title: p("about"), description: t("metaDescription") });
}

export default async function AboutPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const p = await getTranslations("pages");
  const n = await getTranslations("nav");
  const c = await getTranslations("common");
  const content = await api.content("about", locale);

  return (
    <>
      <PageHeader
        title={p("about")}
        intro={block(content, "intro.body", t("intro"))}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p("about") }] }}
      />
      <div className="container-site flex flex-col gap-12 pb-(--section-y)">
        <AnswerBlock id="story" question={t("storyTitle")} answer={block(content, "story.body", t("storyBody"))} />
        <AnswerBlock id="name" question={t("nameTitle")} answer={block(content, "name.body", t("nameBody"))} />
        <nav aria-label={p("about")} className="flex flex-wrap gap-6">
          <TextLink href="/rooms">{n("rooms")}</TextLink>
          <TextLink href="/tea-lounge">{n("teaLounge")}</TextLink>
          <TextLink href="/magic-of-ilam">{n("magicOfIlam")}</TextLink>
          <TextLink href="/contact">{n("contact")}</TextLink>
        </nav>
      </div>
      <RelatedLinks pages={["rooms", "teaLounge", "magicOfIlam", "contact"]} />
    </>
  );
}
