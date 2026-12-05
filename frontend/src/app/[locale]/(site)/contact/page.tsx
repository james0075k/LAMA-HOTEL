import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ContactLinks } from "@/components/sections/contact-links";
import { PageHeader } from "@/components/sections/page-header";
import { SocialLinks } from "@/components/sections/social-links";
import { MapEmbed } from "@/components/ui/map-embed";
import { api } from "@/lib/api/server";
import { mapTarget, socialLinks } from "@/lib/contact";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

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

  // Admin pin (exact) → else the saved address → else Ilam town (lib/contact.ts mapTarget). The English address is
  // used for the lookup on both locales: Google geocodes it most reliably; guests still read the Nepali one.
  const target = mapTarget(hotel ? { ...hotel, address: hotel.address.en } : null);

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
        {socialLinks(settings?.social).length > 0 && (
          <section aria-labelledby="follow">
            <h2 id="follow" className="text-h3 mb-2">
              {t("follow")}
            </h2>
            <p className="text-cloud-slate measure mb-4">{t("followIntro")}</p>
            <SocialLinks social={settings?.social} />
          </section>
        )}
        <section aria-labelledby="find">
          <h2 id="find" className="text-h3 mb-4">
            {t("find")}
          </h2>
          <MapEmbed
            query={target.query}
            zoom={target.zoom}
            placeUrl={hotel?.mapPlaceUrl}
            title={ui("map.title")}
            address={address}
            labels={{ show: ui("map.show"), open: ui("map.open"), consent: ui("map.consent") }}
          />
        </section>
      </div>
    </>
  );
}
