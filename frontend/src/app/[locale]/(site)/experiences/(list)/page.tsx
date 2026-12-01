import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { ExperienceGrid } from "@/components/sections/grids";
import { PageHeader } from "@/components/sections/page-header";
import { api, type Schemas } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

const ORDER: Schemas["Experience"]["category"][] = ["TEA", "CHEESE", "NATURE", "CULTURE"];

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "experiences" });
  return pageMetadata({ locale, path: "/experiences", title: t("title"), description: t("metaDescription") });
}

export default async function ExperiencesPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("experiences");
  const c = await getTranslations("common");
  const [all, settings] = await Promise.all([api.experiences(locale), api.settings()]);

  return (
    <>
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: t("title") }] }}
      />
      <div className="container-site flex flex-col gap-16 pb-(--section-y)">
        {!all ? (
          <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
        ) : all.data.length === 0 ? (
          <EmptyState>{t("empty")}</EmptyState>
        ) : (
          ORDER.map((cat, ci) => {
            const list = all.data.filter((e) => e.category === cat);
            if (list.length === 0) return null;
            return (
              <section key={cat} aria-labelledby={`cat-${cat}`}>
                <h2 id={`cat-${cat}`} className="text-h2 mb-8">
                  {t(`categories.${cat}`)}
                </h2>
                <ExperienceGrid experiences={list} eager={ci === 0} />
              </section>
            );
          })
        )}
      </div>
    </>
  );
}
