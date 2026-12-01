import { BedDouble, Ruler, Users } from "lucide-react";
import Image from "next/image";
import { amenityIcons, type AmenityKey } from "@/components/icons/amenities";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button";
import { Tag } from "./chip";
import { PriceTag } from "./price-tag";

export interface RoomCardProps {
  slug: string;
  name: string;
  summary: string;
  image: { src: string; alt: string };
  facts: { size: string; guests: string; bed: string };
  amenities: { key: AmenityKey; label: string }[];
  fromPaisa: number;
  labels: { from: string; perNight: string; priceNote: string; view: string; checkRates: string };
  /** Above-the-fold card: load its photo eagerly (it is usually the LCP element). */
  priority?: boolean;
  className?: string;
}

/** Room summary card: photo, name, three facts, up to 3 amenities, from-price, two clear actions. */
export function RoomCard({
  slug,
  name,
  summary,
  image,
  facts,
  amenities,
  fromPaisa,
  labels,
  priority = false,
  className,
}: RoomCardProps) {
  return (
    <article
      className={cn("rounded-card border-hairline bg-surface flex h-full flex-col overflow-hidden border", className)}
    >
      <div className="relative aspect-[3/2]">
        <Image
          src={image.src}
          alt={image.alt}
          fill
          priority={priority}
          fetchPriority={priority ? "high" : "auto"}
          sizes="(min-width: 1024px) 33vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col gap-4 p-6">
        <div>
          <h3 className="text-h4">
            <Link href={`/rooms/${slug}`} className="hover:text-terrace transition-colors">
              {name}
            </Link>
          </h3>
          <p className="text-cloud-slate mt-2">{summary}</p>
        </div>
        <ul className="text-cloud-slate flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <li className="flex items-center gap-1.5">
            <Ruler aria-hidden className="text-terrace size-4" strokeWidth={1.5} />
            {facts.size}
          </li>
          <li className="flex items-center gap-1.5">
            <Users aria-hidden className="text-terrace size-4" strokeWidth={1.5} />
            {facts.guests}
          </li>
          <li className="flex items-center gap-1.5">
            <BedDouble aria-hidden className="text-terrace size-4" strokeWidth={1.5} />
            {facts.bed}
          </li>
        </ul>
        {amenities.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {amenities.slice(0, 3).map((a) => (
              <li key={a.key}>
                <Tag icon={amenityIcons[a.key]}>{a.label}</Tag>
              </li>
            ))}
          </ul>
        )}
        <div className="border-hairline mt-auto flex flex-wrap items-end justify-between gap-4 border-t pt-4">
          <PriceTag amountPaisa={fromPaisa} prefix={labels.from} unit={labels.perNight} note={labels.priceNote} />
          <div className="flex gap-2">
            <Link href={`/rooms/${slug}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {labels.view}
            </Link>
            <Link href={`/book?room=${slug}`} className={buttonVariants({ variant: "primary", size: "sm" })}>
              {labels.checkRates}
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
