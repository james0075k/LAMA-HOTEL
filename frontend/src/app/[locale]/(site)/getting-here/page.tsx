import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactLinks } from "@/components/sections/contact-links";
import { AnswerBlock, PageHeader } from "@/components/sections/page-header";
import { RelatedLinks } from "@/components/sections/related-links";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "gettingHere" });
  return pageMetadata({ locale, path: "/getting-here", title: p("gettingHere"), description: t("metaDescription") });
}

export default async function GettingHerePage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("gettingHere");
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  const [content, settings] = await Promise.all([api.content("getting-here", locale), api.settings()]);
  const rows = [
    { from: locale === "ne" ? "भद्रपुर विमानस्थल" : "Bhadrapur airport", key: "bhadrapur" },
    { from: locale === "ne" ? "काँकडभिट्टा" : "Kakarbhitta", key: "kakarbhitta" },
    { from: locale === "ne" ? "काठमाडौं" : "Kathmandu", key: "kathmandu" },
  ];

  return (
    <>
      <PageHeader
        title={p("gettingHere")}
        intro={block(content, "intro.body", t("intro"))}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p("gettingHere") }] }}
      />
      <div className="container-site flex flex-col gap-14 pb-(--section-y)">
        <section aria-labelledby="from-ktm" className="flex flex-col gap-8">
          <h2 id="from-ktm" className="text-h2">
            {t("fromKtmTitle")}
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-card border-hairline bg-surface border p-6">
              <h3 className="text-h4">{t("flyTitle")}</h3>
              <p className="mt-2">{block(content, "fly.body", t("flyBody"))}</p>
            </div>
            <div className="rounded-card border-hairline bg-surface border p-6">
              <h3 className="text-h4">{t("roadTitle")}</h3>
              <p className="mt-2">{block(content, "road.body", t("roadBody"))}</p>
            </div>
          </div>
        </section>
        <section aria-labelledby="distances">
          <h2 id="distances" className="text-h3 mb-4">
            {t("tableTitle")}
          </h2>
          <ScrollRegion label={t("tableTitle")}>
            <table className="w-full min-w-[28rem] text-sm">
              <thead className="text-cloud-slate border-hairline border-b">
                <tr>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("colFrom")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("colDistance")}
                  </th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">
                    {t("colTime")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-hairline border-b last:border-0">
                    <th scope="row" className="px-4 py-3 text-start font-medium">
                      {r.from}
                    </th>
                    <td className="px-4 py-3">{block(content, `distance.${r.key}`, c("todo"))}</td>
                    <td className="px-4 py-3">{block(content, `time.${r.key}`, c("todo"))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollRegion>
        </section>
        <AnswerBlock
          id="transfer"
          question={t("transferTitle")}
          answer={block(content, "transfer.body", t("transferBody"))}
        />
        <ContactLinks hotel={settings?.hotel ?? null} />
      </div>
      <RelatedLinks pages={["rooms", "magicOfIlam", "faq", "contact"]} />
    </>
  );
}
