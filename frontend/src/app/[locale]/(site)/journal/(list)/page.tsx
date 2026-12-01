import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DataUnavailable, EmptyState } from "@/components/sections/data-unavailable";
import { PageHeader } from "@/components/sections/page-header";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/api/server";
import { asLocale, type LocaleParams } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = asLocale((await params).locale);
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "journal" });
  return pageMetadata({ locale, path: "/journal", title: p("journal"), description: t("metaDescription") });
}

export default async function JournalPage({ params }: { params: LocaleParams }) {
  const locale = asLocale((await params).locale);
  setRequestLocale(locale);
  const t = await getTranslations("journal");
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  const posts = await api.posts(locale, 24);
  const fmt = new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Kathmandu",
  });

  return (
    <>
      <PageHeader
        title={p("journal")}
        intro={t("intro")}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p("journal") }] }}
      />
      <div className="container-site pb-(--section-y)">
        {!posts ? (
          <DataUnavailable />
        ) : posts.data.length === 0 ? (
          <EmptyState>{t("empty")}</EmptyState>
        ) : (
          <ul className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {posts.data.map((post) => (
              <li key={post.id}>
                <article className="flex h-full flex-col gap-3">
                  {post.cover && (
                    <div className="rounded-card relative aspect-[3/2] overflow-hidden">
                      <Image
                        src={post.cover.url}
                        alt={post.cover.alt}
                        fill
                        sizes="(min-width: 1024px) 33vw, 100vw"
                        className="object-cover"
                      />
                    </div>
                  )}
                  <time dateTime={post.publishedAt} className="text-cloud-slate text-sm">
                    {fmt.format(new Date(post.publishedAt))}
                  </time>
                  <h2 className="text-h4">
                    <Link href={`/journal/${post.slug}`} className="hover:text-terrace">
                      {post.title}
                    </Link>
                  </h2>
                  <p className="text-cloud-slate">{post.excerpt}</p>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
