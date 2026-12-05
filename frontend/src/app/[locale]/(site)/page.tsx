import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NewsletterForm } from "@/components/forms/newsletter-form";
import { JsonLd } from "@/components/seo/json-ld";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { ExperienceGrid, ReviewGrid } from "@/components/sections/grids";
import { HomeHero } from "@/components/sections/home-hero";
import { MagicStory } from "@/components/sections/magic-story";
import { Accordion } from "@/components/ui/accordion";
import { buttonVariants } from "@/components/ui/button";
import { CollectionSlider } from "@/components/ui/collection-slider";
import { SectionIntro } from "@/components/ui/section-intro";
import { TextLink } from "@/components/ui/text-link";
import { Link } from "@/i18n/navigation";
import { api, block } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { pageMetadata } from "@/lib/seo/metadata";
import { faqPageSchema, reviewSchemas } from "@/lib/seo/schema";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const t = await getTranslations({ locale, namespace: "home" });
  return pageMetadata({
    locale,
    path: "/",
    title: t("metaTitle"),
    description: t("metaDescription"),
    image: { url: "/placeholder/terraces-mist.webp", alt: t("heroTitle"), width: 896, height: 1200 },
  });
}

export default async function HomePage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const ui = await getTranslations("ui");

  const [content, settings, experiences, reviews, faqs, posts] = await Promise.all([
    api.content("home", locale),
    api.settings(),
    api.experiences(locale),
    api.reviews(3),
    api.faqs(locale),
    api.posts(locale, 3),
  ]);
  const homeFaqs = (faqs?.data ?? []).slice(0, 4);

  return (
    <>
      {/* Hotel + Organization come from the site layout; here: the FAQ teaser and the reviews shown. */}
      <JsonLd data={[faqPageSchema(homeFaqs), ...reviewSchemas(reviews?.data ?? [])]} />

      <HomeHero
        title={block(content, "hero.title", t("heroTitle"))}
        lead={block(content, "hero.lead", t("heroLead"))}
        image={placeholder("terraces", t("heroTitle"))}
      />

      {/* Answer-first: the quotable paragraph about what makes us different */}
      <section className="container-site section-y" aria-labelledby="unique">
        <SectionIntro id="unique" title={t("uniqueTitle")} intro={block(content, "unique.body", t("uniqueBody"))} />
      </section>

      <section className="container-site pb-(--section-y)" aria-labelledby="collections">
        <SectionIntro id="collections" title={t("collectionsTitle")} intro={t("collectionsIntro")} className="mb-10" />
        <CollectionSlider
          label={t("collectionsLabel")}
          labels={{ previous: ui("previous"), next: ui("next"), slide: ui.raw("slide") as string }}
          items={[
            {
              id: "rooms",
              title: t("colRooms"),
              caption: t("colRoomsCaption"),
              image: { src: "/placeholder/suite-slate.webp", alt: t("colRooms") },
              href: "/rooms",
            },
            {
              id: "tea",
              title: t("colTea"),
              caption: t("colTeaCaption"),
              image: { src: "/placeholder/tea-pour.webp", alt: t("colTea") },
              href: "/tea-lounge",
            },
            {
              id: "events",
              title: t("colEvents"),
              caption: t("colEventsCaption"),
              image: { src: "/placeholder/dining-pavilion.webp", alt: t("colEvents") },
              href: "/private-dining-events",
            },
          ]}
        />
      </section>

      <MagicStory
        title={t("magicTitle")}
        intro={t("magicIntro")}
        cta={{ href: "/magic-of-ilam", label: t("magicCta") }}
        steps={[
          { title: t("magic1Title"), body: t("magic1Body"), image: placeholder("terraces", t("magic1Title")) },
          { title: t("magic2Title"), body: t("magic2Body"), image: placeholder("dining", t("magic2Title")) },
          { title: t("magic3Title"), body: t("magic3Body"), image: placeholder("suite", t("magic3Title")) },
        ]}
      />

      <section className="container-site section-y" aria-labelledby="things">
        <SectionIntro
          id="things"
          title={t("thingsTitle")}
          intro={t("thingsIntro")}
          action={<TextLink href="/experiences">{t("thingsCta")}</TextLink>}
          className="mb-10"
        />
        {experiences ? (
          <ExperienceGrid experiences={experiences.data.slice(0, 6)} />
        ) : (
          <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
        )}
      </section>

      <section className="bg-surface border-hairline border-y" aria-labelledby="dining">
        <div className="container-site section-y flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="measure">
            <h2 id="dining" className="text-h2">
              {t("diningTitle")}
            </h2>
            <p className="text-lead text-cloud-slate mt-3">{t("diningBody")}</p>
          </div>
          <Link href="/dining" className={cn(buttonVariants({ variant: "secondary" }), "w-fit")}>
            {t("diningCta")}
          </Link>
        </div>
      </section>

      <section className="container-site section-y" aria-labelledby="reviews">
        <SectionIntro id="reviews" title={t("reviewsTitle")} className="mb-10" />
        {reviews && reviews.data.length > 0 ? (
          <ReviewGrid reviews={reviews.data} />
        ) : (
          <EmptyState>{t("reviewsEmpty")}</EmptyState>
        )}
      </section>

      <section className="container-site pb-(--section-y)" aria-labelledby="faq">
        <SectionIntro
          id="faq"
          title={t("faqTitle")}
          action={<TextLink href="/faq">{t("faqCta")}</TextLink>}
          className="mb-8"
        />
        {homeFaqs.length > 0 ? (
          <Accordion items={homeFaqs.map((f) => ({ id: f.id, question: f.question, answer: f.answer }))} />
        ) : (
          <DataUnavailable whatsapp={settings?.hotel.whatsapp} />
        )}
      </section>

      {posts && posts.data.length > 0 && (
        <section className="container-site pb-(--section-y)" aria-labelledby="journal">
          <SectionIntro
            id="journal"
            title={t("journalTitle")}
            action={<TextLink href="/journal">{t("journalCta")}</TextLink>}
            className="mb-8"
          />
          <ul className="grid gap-6 md:grid-cols-3">
            {posts.data.map((p) => (
              <li key={p.id} className="rounded-card border-hairline bg-surface border p-6">
                <h3 className="text-h4">
                  <Link href={`/journal/${p.slug}`} className="hover:text-terrace">
                    {p.title}
                  </Link>
                </h3>
                <p className="text-cloud-slate mt-2">{p.excerpt}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bg-band text-on-band" aria-labelledby="newsletter">
        <div className="container-site section-y grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <h2 id="newsletter" className="text-h2 text-on-band">
              {t("newsletterTitle")}
            </h2>
            <p className="text-on-band/85 mt-3">{t("newsletterBody")}</p>
          </div>
          <NewsletterForm onDark />
        </div>
      </section>
    </>
  );
}
