import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { PageHeader } from "@/components/sections/page-header";
import { RichText } from "@/components/sections/rich-text";
import { api } from "@/lib/api/server";
import { asLocale } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";
import { articleSchema, breadcrumbSchema } from "@/lib/seo/schema";

type Params = Promise<{ locale: string; slug: string }>;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  const post = await api.post(slug, locale);
  if (!post) return {};
  return pageMetadata({
    locale,
    path: `/journal/${slug}`,
    title: post.title,
    description: post.excerpt,
    type: "article",
    ...(post.cover
      ? { image: { url: post.cover.url, alt: post.cover.alt, width: post.cover.width, height: post.cover.height } }
      : {}),
  });
}

export default async function PostPage({ params }: { params: Params }) {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  setRequestLocale(locale);
  const post = await api.post(slug, locale);
  if (!post) notFound();
  const t = await getTranslations("journal");
  const p = await getTranslations("pages");
  const c = await getTranslations("common");
  const fmt = new Intl.DateTimeFormat(locale === "ne" ? "ne-NP" : "en-GB", {
    dateStyle: "long",
    timeZone: "Asia/Kathmandu",
  });

  return (
    <article>
      <JsonLd
        data={[
          articleSchema(post, locale),
          breadcrumbSchema(
            [
              { name: c("home"), path: "/" },
              { name: p("journal"), path: "/journal" },
              { name: post.title, path: `/journal/${post.slug}` },
            ],
            locale,
          ),
        ]}
      />
      <PageHeader
        title={post.title}
        intro={post.excerpt}
        crumbs={{
          label: c("breadcrumb"),
          items: [{ label: c("home"), href: "/" }, { label: p("journal"), href: "/journal" }, { label: post.title }],
        }}
      >
        <p className="text-cloud-slate mt-4 text-sm">
          {t("by", { author: post.authorName })} ·{" "}
          <time dateTime={post.publishedAt}>{fmt.format(new Date(post.publishedAt))}</time>
        </p>
      </PageHeader>
      <div className="container-site flex flex-col gap-10 pb-(--section-y)">
        {post.cover && (
          <div className="rounded-glass relative aspect-[16/9] overflow-hidden">
            <Image src={post.cover.url} alt={post.cover.alt} fill priority sizes="100vw" className="object-cover" />
          </div>
        )}
        <RichText doc={post.body} />
      </div>
    </article>
  );
}
