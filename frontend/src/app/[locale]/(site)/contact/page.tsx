import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactLinks } from "@/components/sections/contact-links";
import { PageHeader } from "@/components/sections/page-header";
import { MapEmbed } from "@/components/ui/map-embed";
import { api } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";
import { ILAM } from "@/lib/weather";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "contact" });
  return pageMetadata({ locale, path: "/contact", title: p("contact"), description: t("metaDescription") });
}

export default async function ContactPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  const ui = await getTranslations("ui");
  const settings = await api.settings();
  const hotel = settings?.hotel ?? null;
  const address = hotel ? (locale === "ne" ? (hotel.address.ne ?? hotel.address.en) : hotel.address.en) : t("missing");

  return (
    <>
      <PageHeader
        title={p("contact")}
        intro={t("intro")}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p("contact") }] }}
      />
      <div className="container-site flex flex-col gap-14 pb-(--section-y)">
        <section aria-labelledby="reach">
          <h2 id="reach" className="text-h3 mb-4">
            {t("reach")}
          </h2>
          <ContactLinks hotel={hotel} />
          <p className="text-cloud-slate mt-4">{t("hours")}</p>
        </section>
        <section aria-labelledby="find">
          <h2 id="find" className="text-h3 mb-4">
            {t("find")}
          </h2>
          <MapEmbed
            lat={hotel?.mapLat ?? ILAM.lat}
            lng={hotel?.mapLng ?? ILAM.lng}
            title={ui("map.title")}
            address={address}
            labels={{ show: ui("map.show"), open: ui("map.open"), consent: ui("map.consent") }}
          />
        </section>
      </div>
    </>
  );
}
