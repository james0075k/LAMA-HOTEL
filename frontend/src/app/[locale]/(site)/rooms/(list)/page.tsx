import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { RoomGrid } from "@/components/sections/grids";
import { PageHeader } from "@/components/sections/page-header";
import { ScrollRegion } from "@/components/ui/scroll-region";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { formatNPR } from "@/lib/money";
import { pageMetadata } from "@/lib/seo/metadata";
import { breadcrumbSchema } from "@/lib/seo/schema";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "rooms" });
  return pageMetadata({ locale, path: "/rooms", title: t("title"), description: t("metaDescription") });
}

export default async function RoomsPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("rooms");
  const c = await getTranslations("common");
  const [rooms, settings] = await Promise.all([api.rooms(locale), api.settings()]);

  return (
    <>
      <JsonLd
        data={breadcrumbSchema(
          [
            { name: c("home"), path: "/" },
            { name: t("title"), path: "/rooms" },
          ],
          locale,
        )}
      />
      <PageHeader
        title={t("title")}
        intro={t("intro")}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: t("title") }] }}
      />
      <div className="container-site flex flex-col gap-16 pb-(--section-y)">
        {!rooms ? (
          <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
        ) : rooms.data.length === 0 ? (
          <EmptyState>{t("empty")}</EmptyState>
        ) : (
          <>
            <RoomGrid rooms={rooms.data} eager />
            {/* Comparable facts in a table: easy to scan, easy for search and AI answers to quote (AEO). */}
            <section aria-labelledby="compare">
              <h2 id="compare" className="text-h3 mb-6">
                {t("compareTitle")}
              </h2>
              <ScrollRegion label={t("compareTitle")}>
                <table className="w-full min-w-[40rem] text-start text-sm">
                  <thead className="text-cloud-slate border-hairline border-b">
                    <tr>
                      {(["colRoom", "colSize", "colGuests", "colBed", "colView", "colFrom"] as const).map((k) => (
                        <th key={k} scope="col" className="px-4 py-3 text-start font-medium">
                          {t(k)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.data.map((r) => (
                      <tr key={r.slug} className="border-hairline border-b last:border-0">
                        <th scope="row" className="px-4 py-3 text-start font-medium">
                          <Link href={`/rooms/${r.slug}`} className="text-tea-shade underline-offset-4 hover:underline">
                            {r.name}
                          </Link>
                        </th>
                        <td className="px-4 py-3">{r.sizeM2} m²</td>
                        <td className="px-4 py-3">{r.maxAdults + r.maxChildren}</td>
                        <td className="px-4 py-3">{r.bedType}</td>
                        <td className="px-4 py-3">{r.view}</td>
                        <td className="px-4 py-3 tabular-nums">{formatNPR(r.fromPaisa, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollRegion>
            </section>
          </>
        )}
      </div>
    </>
  );
}
