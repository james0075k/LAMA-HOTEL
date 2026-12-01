import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookMessages } from "@/components/booking/book-messages";
import { ExperienceBooking } from "@/components/booking/experience-booking";
import { JsonLd } from "@/components/seo/json-ld";
import { ContactLinks } from "@/components/sections/contact-links";
import { ExperienceGrid } from "@/components/sections/grids";
import { PageHeader } from "@/components/sections/page-header";
import { PriceTag } from "@/components/ui/price-tag";
import { api } from "@/lib/api/server";
import { whatsappHref } from "@/lib/contact";
import { todayInNepal } from "@/lib/booking/today";
import { asLocale } from "@/lib/locale";
import { categoryPlaceholder, firstImage } from "@/lib/placeholder-images";
import { formatNPR } from "@/lib/money";
import { metaText, pageMetadata } from "@/lib/seo/metadata";
import { touristAttractionSchema } from "@/lib/seo/schema";

type Params = Promise<{ locale: string; slug: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  const exp = await api.experience(slug, locale);
  if (!exp) return {};
  const t = await getTranslations({ locale, namespace: "experiences" });
  const fallback = t("metaFallback", {
    name: exp.name,
    minutes: exp.durationMin,
    price: formatNPR(exp.pricePaisa, locale),
  });
  return pageMetadata({
    locale,
    path: `/experiences/${slug}`,
    title: `${exp.name} in Ilam`,
    description: metaText(exp.summary, fallback),
  });
}

export default async function ExperiencePage({ params }: { params: Params }) {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  setRequestLocale(locale);
  const [exp, all, settings] = await Promise.all([
    api.experience(slug, locale),
    api.experiences(locale),
    api.settings(),
  ]);
  if (!exp) notFound();
  const t = await getTranslations("experiences");
  const b = await getTranslations("book.experienceBook");
  const c = await getTranslations("common");
  const img = firstImage(exp.images, categoryPlaceholder(exp.category), exp.name);
  const related = (all?.data ?? []).filter((e) => e.slug !== exp.slug && e.category === exp.category).slice(0, 3);
  const duration =
    exp.durationMin % 60 === 0 ? c("hours", { n: exp.durationMin / 60 }) : c("minutes", { n: exp.durationMin });

  return (
    <>
      <JsonLd data={[touristAttractionSchema(exp, locale)]} />
      <PageHeader
        title={exp.name}
        intro={exp.summary}
        crumbs={{
          label: c("breadcrumb"),
          items: [{ label: c("home"), href: "/" }, { label: t("title"), href: "/experiences" }, { label: exp.name }],
        }}
      />
      <div className="container-site flex flex-col gap-16 pb-(--section-y)">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div className="rounded-glass relative aspect-[4/3] overflow-hidden">
            <Image
              src={img.url}
              alt={img.alt}
              fill
              priority
              fetchPriority="high"
              sizes="(min-width: 1024px) 60vw, 100vw"
              className="object-cover"
            />
          </div>
          <div className="flex flex-col gap-6">
            <dl className="rounded-card border-hairline bg-surface grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border p-6">
              <dt className="text-cloud-slate">{t("duration")}</dt>
              <dd>{duration}</dd>
              <dt className="text-cloud-slate">{t("groupSize")}</dt>
              <dd>{c("upTo", { n: exp.maxGuests })}</dd>
              <dt className="text-cloud-slate">{t("price")}</dt>
              <dd>
                <PriceTag amountPaisa={exp.pricePaisa} unit={c("perPerson")} />
              </dd>
              <dd className="text-cloud-slate col-span-2 text-sm">{exp.isHotelRun ? c("hotelRun") : c("partner")}</dd>
            </dl>
            <section id="book" aria-labelledby="book-title" className="flex flex-col gap-4">
              <h2 id="book-title" className="text-h4">
                {b("title")}
              </h2>
              <p className="text-cloud-slate">{b("intro")}</p>
              <BookMessages>
                <ExperienceBooking
                  slug={exp.slug}
                  pricePaisa={exp.pricePaisa}
                  maxGuests={exp.maxGuests}
                  today={todayInNepal()}
                  whatsapp={whatsappHref(settings?.hotel.whatsapp, exp.name)}
                />
              </BookMessages>
              <h3 id="enquire" className="text-tea-shade mt-4 font-medium">
                {t("enquire")}
              </h3>
              <p className="text-cloud-slate">{t("askFirst")}</p>
              <ContactLinks hotel={settings?.hotel ?? null} message={exp.name} />
            </section>
          </div>
        </div>
        {exp.body && <p className="text-lead measure">{exp.body}</p>}
        {related.length > 0 && (
          <section aria-labelledby="related">
            <h2 id="related" className="text-h3 mb-6">
              {t("related")}
            </h2>
            <ExperienceGrid experiences={related} />
          </section>
        )}
      </div>
    </>
  );
}
