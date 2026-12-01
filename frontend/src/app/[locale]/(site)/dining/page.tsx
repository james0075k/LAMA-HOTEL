import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LazyDiningForm } from "@/components/forms/lazy-forms";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { JsonLd } from "@/components/seo/json-ld";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { pageMetadata } from "@/lib/seo/metadata";
import { bbqEventSchema, restaurantSchema } from "@/lib/seo/schema";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "dining" });
  return pageMetadata({ locale, path: "/dining", title: p("dining"), description: t("metaDescription") });
}

export default async function DiningPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("dining");
  const p = await getTranslations("pages");
  const [content, settings] = await Promise.all([api.content("dining", locale), api.settings()]);
  const d = settings?.dining;
  const dayName = (n: number) =>
    new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", { weekday: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(2024, 0, 7 + n)), // 7 Jan 2024 was a Sunday
    );

  return (
    <>
      <JsonLd
        data={[
          restaurantSchema(settings, locale),
          bbqEventSchema(
            settings,
            locale,
            t("bbq"),
            d && d.bbqNights.length > 0 ? t("bbqNights", { days: d.bbqNights.map(dayName).join(", ") }) : "",
          ),
        ]}
      />
      <PageHeader
        title={p("dining")}
        intro={block(content, "intro.body", t("intro"))}
        image={placeholder("dining", p("dining"))}
      />
      <div className="container-site section-y grid gap-16 lg:grid-cols-2">
        <div className="flex flex-col gap-12">
          {d && (
            <section aria-labelledby="hours">
              <h2 id="hours" className="text-h3">
                {t("hoursTitle")}
              </h2>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2">
                {(["breakfast", "lunch", "dinner"] as const).map((m) => (
                  <div key={m} className="contents">
                    <dt className="text-cloud-slate">{t(m)}</dt>
                    <dd className="tabular-nums">
                      {d[m].from}–{d[m].to}
                    </dd>
                  </div>
                ))}
              </dl>
              {d.bbqNights.length > 0 && (
                <p className="mt-4">{t("bbqNights", { days: d.bbqNights.map(dayName).join(", ") })}</p>
              )}
            </section>
          )}
          <AnswerBlock id="breakfast-q" question={t("breakfastTitle")} answer={t("breakfastBody")} />
          <AnswerBlock id="veg-q" question={t("vegTitle")} answer={block(content, "vegetarian.body", t("vegBody"))} />
        </div>
        <section aria-labelledby="table-form" className="rounded-glass border-hairline bg-surface border p-6 md:p-8">
          <h2 id="table-form" className="text-h3">
            {t("formTitle")}
          </h2>
          <p className="text-cloud-slate mt-2 mb-6">{t("formIntro")}</p>
          <LazyDiningForm />
        </section>
      </div>
      <RelatedLinks pages={["privateDiningEvents", "teaLounge", "rooms", "faq"]} />
    </>
  );
}
