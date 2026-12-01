import Image from "next/image";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface MediaCardProps {
  title: string;
  caption?: string;
  image: { src: string; alt: string };
  href: string;
  /** Small badge in the top corner, e.g. "Signature" */
  badge?: ReactNode;
  /** Pass the LCP-relevant card only. */
  priority?: boolean;
  sizes?: string;
  className?: string;
}

/**
 * Large photo card with a glass caption (glass is allowed here: it sits on the photo).
 * The whole card is one link; the title is the link text.
 */
export function MediaCard({
  title,
  caption,
  image,
  href,
  badge,
  priority,
  sizes = "(min-width: 1024px) 40vw, 85vw",
  className,
}: MediaCardProps) {
  return (
    <article className={cn("group rounded-glass relative isolate aspect-[4/5] overflow-hidden", className)}>
      <Image
        src={image.src}
        alt={image.alt}
        fill
        sizes={sizes}
        priority={priority}
        fetchPriority={priority ? "high" : "auto"}
        className="-z-10 object-cover transition-transform duration-[900ms] ease-(--ease-mist) group-hover:scale-[1.03]"
      />
      {badge && <div className="absolute start-4 top-4">{badge}</div>}
      <div className="glass rounded-card on-photo absolute inset-x-3 bottom-3 p-5 [--glass-bg:var(--glass-tea-bg)] [--glass-border:var(--glass-tea-border)]">
        <h3 className="text-h4 text-on-photo">
          <Link href={href} className="after:absolute after:inset-0 after:content-['']">
            {title}
          </Link>
        </h3>
        {caption && <p className="mt-1 text-sm opacity-90">{caption}</p>}
      </div>
    </article>
  );
}
