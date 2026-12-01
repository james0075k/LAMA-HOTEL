import { getTranslations } from "next-intl/server";
import { isAmenityKey } from "@/components/icons/amenities";
import { ExperienceCard } from "@/components/ui/experience-card";
import { ReviewCard } from "@/components/ui/review-card";
import { RoomCard } from "@/components/ui/room-card";
import type { Schemas } from "@/lib/api/server";
import { categoryPlaceholder, firstImage } from "@/lib/placeholder-images";

/** Room types → RoomCards (server component: all copy from messages, data from the API). */
/** `eager`: the grid is near the top of the page → the first photo is the LCP image, don't lazy-load it. */
export async function RoomGrid({ rooms, eager = false }: { rooms: Schemas["RoomType"][]; eager?: boolean }) {
  const t = await getTranslations();
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {rooms.map((r, i) => (
        <li key={r.slug} className="min-w-0">
          <RoomCard
            slug={r.slug}
            name={r.name}
            summary={r.summary}
            image={(({ url, alt }) => ({ src: url, alt }))(firstImage(r.images, "suite", r.name))}
            facts={{
              size: `${String(r.sizeM2)} m²`,
              guests: t("common.upTo", { n: r.maxAdults + r.maxChildren }),
              bed: r.bedType,
            }}
            amenities={r.amenities.filter(isAmenityKey).map((key) => ({ key, label: t(`amenities.${key}`) }))}
            fromPaisa={r.fromPaisa}
            priority={eager && i === 0}
            labels={{
              from: t("common.from"),
              perNight: t("common.perNight"),
              priceNote: t("ui.priceNote"),
              view: t("rooms.view"),
              checkRates: t("common.checkRates"),
            }}
          />
        </li>
      ))}
    </ul>
  );
}

export async function ExperienceGrid({
  experiences,
  eager = false,
}: {
  experiences: Schemas["Experience"][];
  eager?: boolean;
}) {
  const t = await getTranslations();
  return (
    <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
      {experiences.map((e, i) => {
        const img = firstImage(e.images, categoryPlaceholder(e.category), e.name);
        const hours =
          e.durationMin % 60 === 0
            ? t("common.hours", { n: e.durationMin / 60 })
            : t("common.minutes", { n: e.durationMin });
        return (
          <li key={e.slug} className="min-w-0">
            <ExperienceCard
              slug={e.slug}
              title={e.name}
              summary={e.summary}
              image={{ src: img.url, alt: img.alt }}
              schedule={`${hours} · ${e.isHotelRun ? t("common.hotelRun") : t("common.partner")}`}
              capacity={t("common.upTo", { n: e.maxGuests })}
              pricePaisa={e.pricePaisa}
              priority={eager && i === 0}
              labels={{ perPerson: t("common.perPerson"), book: t("experiences.enquire") }}
            />
          </li>
        );
      })}
    </ul>
  );
}

export async function ReviewGrid({ reviews }: { reviews: Schemas["Review"][] }) {
  const t = await getTranslations("ui");
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {reviews.map((r) => (
        <li key={r.id} className="min-w-0">
          <ReviewCard
            quote={r.body}
            author={r.author}
            {...(r.country ? { country: r.country } : {})}
            rating={r.rating}
            ratingLabel={t("ratingLabel", { value: r.rating })}
          />
        </li>
      ))}
    </ul>
  );
}
