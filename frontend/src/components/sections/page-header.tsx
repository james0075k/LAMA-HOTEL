import Image from "next/image";
import { getLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumbs, type Crumb } from "@/components/ui/breadcrumbs";
import { GlassPanel } from "@/components/ui/glass-panel";
import type { Img } from "@/lib/placeholder-images";
import { breadcrumbSchema } from "@/lib/seo/schema";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  /** 40–60 word answer-first paragraph (AEO): it should make sense quoted on its own. */
  intro: string;
  crumbs?: { label: string; items: Crumb[] };
  /** With an image the header is a full-bleed photo hero and the header bar floats over it (overlayRoutes). */
  image?: Img;
  children?: ReactNode;
}

/** One h1 per page, answer-first intro, optional breadcrumb trail (+ its BreadcrumbList JSON-LD). */
export async function PageHeader({ title, intro, crumbs, image, children }: PageHeaderProps) {
  const locale = (await getLocale()) === "ne" ? "ne" : "en";
  const trail = crumbs ? (
    <JsonLd
      data={breadcrumbSchema(
        crumbs.items.map((c) => ({ name: c.label, ...(c.href ? { path: c.href } : {}) })),
        locale,
      )}
    />
  ) : null;
  if (image) {
    return (
      <section className="relative isolate -mt-(--header-h) flex min-h-[70svh] items-end overflow-hidden">
        {trail}
        <Image
          src={image.url}
          alt={image.alt}
          fill
          priority
          fetchPriority="high"
          sizes="100vw"
          className="-z-20 object-cover"
        />
        <div aria-hidden className="from-ink/75 via-ink/25 absolute inset-0 -z-10 bg-linear-to-t to-transparent" />
        <div className="container-site pt-32 pb-10 md:pb-14">
          <GlassPanel tone="tea" className="max-w-3xl p-6 md:p-8">
            <h1 className="text-h1 text-on-photo">{title}</h1>
            <p className="text-lead mt-4">{intro}</p>
            {children}
          </GlassPanel>
        </div>
      </section>
    );
  }
  return (
    <header className={cn("container-site pt-10 pb-8 md:pt-16 md:pb-12")}>
      {trail}
      {crumbs && <Breadcrumbs label={crumbs.label} items={crumbs.items} />}
      <h1 className="text-h1 mt-4 max-w-4xl">{title}</h1>
      <p className="text-lead text-cloud-slate measure mt-4">{intro}</p>
      {children}
    </header>
  );
}

/** A question-shaped H2 with its answer — the AEO building block. */
export function AnswerBlock({ question, answer, id }: { question: string; answer: string; id?: string }) {
  return (
    <section aria-labelledby={id} className="measure">
      <h2 id={id} className="text-h3">
        {question}
      </h2>
      <p className="text-ink mt-3">{answer}</p>
    </section>
  );
}
