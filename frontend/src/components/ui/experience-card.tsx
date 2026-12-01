import { Clock, Users } from "lucide-react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";
import { PriceTag } from "./price-tag";

export interface ExperienceCardProps {
  slug: string;
  title: string;
  summary: string;
  image: { src: string; alt: string };
  /** e.g. "90 minutes · daily at 7:00" */
  schedule: string;
  /** e.g. "Up to 6 guests" */
  capacity: string;
  pricePaisa: number;
  labels: { perPerson: string; book: string };
  /** Above-the-fold card: load its photo eagerly (it is usually the LCP element). */
  priority?: boolean;
  className?: string;
}

/** Experience card (tea tasting, cheese tasting, walks): photo with a glass schedule caption, then details. */
export function ExperienceCard({
  slug,
  title,
  summary,
  image,
  schedule,
  capacity,
  pricePaisa,
  labels,
  priority = false,
  className,
}: ExperienceCardProps) {
  return (
    <article
      className={cn("rounded-card border-hairline bg-surface flex h-full flex-col overflow-hidden border", className)}
    >
      <div className="relative aspect-[4/3]">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          priority={priority}
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover"
        />
        <p className="glass rounded-input on-photo absolute start-3 bottom-3 flex items-center gap-1.5 px-3 py-1.5 text-sm shadow-none [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]">
          <Clock aria-hidden className="size-4" strokeWidth={1.5} />
          {schedule}
        </p>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <h3 className="text-h4">
          <Link href={`/experiences/${slug}`} className="hover:text-terrace transition-colors">
            {title}
          </Link>
        </h3>
        <p className="text-cloud-slate">{summary}</p>
        <p className="text-cloud-slate flex items-center gap-1.5 text-sm">
          <Users aria-hidden className="text-terrace size-4" strokeWidth={1.5} />
          {capacity}
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 pt-2">
          <PriceTag amountPaisa={pricePaisa} unit={labels.perPerson} />
          <Link href={`/experiences/${slug}#book`} className={buttonVariants({ variant: "primary", size: "sm" })}>
            {labels.book}
          </Link>
        </div>
      </div>
    </article>
  );
}
