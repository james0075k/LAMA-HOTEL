import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { api, block } from "@/lib/api/server";
import type { Locale } from "@/lib/locale";
import { pageMetadata } from "@/lib/seo/metadata";
import { PageHeader } from "./page-header";

type Doc = "privacy" | "terms" | "cancellation";

/** Legal text lives in admin content blocks (page "legal-<doc>", key "body"); until then a visible TODO. */
export async function legalMetadata(locale: Locale, doc: Doc): Promise<Metadata> {
  const p = await getTranslations({ locale, namespace: "pages" });
  const t = await getTranslations({ locale, namespace: "legal" });
  return pageMetadata({ locale, path: `/legal/${doc}`, title: p(doc), description: t(`${doc}Intro`) });
}

export async function LegalPage({ locale, doc }: { locale: Locale; doc: Doc }) {
  const p = await getTranslations("pages");
  const t = await getTranslations("legal");
  const c = await getTranslations("common");
  const content = await api.content(`legal-${doc}`, locale);
  const body = block(content, "body", t("pending"));
  return (
    <>
      <PageHeader
        title={p(doc)}
        intro={t(`${doc}Intro`)}
        crumbs={{ label: c("breadcrumb"), items: [{ label: c("home"), href: "/" }, { label: p(doc) }] }}
      />
      <div className="container-site measure pb-(--section-y) whitespace-pre-line">{body}</div>
    </>
  );
}
