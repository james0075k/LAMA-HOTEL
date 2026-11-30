import { RatingStars } from "./rating-stars";

export interface ReviewCardProps {
  quote: string;
  author: string;
  country?: string;
  rating: number;
  ratingLabel: string;
  /** e.g. "Google review · March 2026" (already translated) */
  meta?: string;
}

/** Guest review. Quotes are real reviews only — never invented (content voice rule). */
export function ReviewCard({ quote, author, country, rating, ratingLabel, meta }: ReviewCardProps) {
  return (
    <figure className="rounded-card border-hairline bg-surface flex h-full flex-col gap-4 border p-6">
      <RatingStars value={rating} label={ratingLabel} />
      <blockquote className="text-ink text-lead flex-1">
        <p>{quote}</p>
      </blockquote>
      <figcaption className="text-sm">
        <span className="text-tea-shade font-medium">{author}</span>
        {country && <span className="text-cloud-slate">, {country}</span>}
        {meta && <span className="text-cloud-slate block">{meta}</span>}
      </figcaption>
    </figure>
  );
}
