import type { Schemas } from "@/lib/api/server";
import { googlePlaceLink, socialLinks } from "@/lib/contact";
import { absoluteUrl, localePath, metaText, type Locale } from "./metadata";

/*
 * JSON-LD builders (schema.org). One helper per type; pages render them with <JsonLd>.
 * Only facts we actually have: empty contact fields are omitted, ratings come only from published real reviews.
 */

type Json = Record<string, unknown>;
type Settings = Schemas["PublicSettings"];

const rupees = (paisa: number) => (paisa / 100).toFixed(2);
const nonEmpty = (v: string | null | undefined) => (v && !v.includes("[[TODO") ? v : undefined);
/** `description` only when there is real text left after removing [[TODO]] fragments. */
const described = (text: string): { description?: string } => {
  const clean = metaText(text, "");
  return clean ? { description: clean } : {};
};
/** Social profiles (admin → Settings → Social) — tells Google and AI assistants these accounts are the hotel's. */
const sameAs = (settings: Settings | null): Json => {
  const urls = socialLinks(settings?.social).map((l) => l.href);
  return urls.length ? { sameAs: urls } : {};
};
/** The hotel's own Google Maps listing, only when staff saved one (a bare coordinate search adds nothing). */
const hasMap = (h: Settings["hotel"] | undefined): Json => {
  const link = googlePlaceLink(h?.mapPlaceUrl);
  return link ? { hasMap: link } : {};
};
const formatRupees = (paisa: number) => Math.round(paisa / 100).toLocaleString("en-US");

export interface HotelExtras {
  rating?: Schemas["ReviewSummary"] | null;
  rooms?: Schemas["RoomType"][] | null;
  image?: string | undefined;
}

export function hotelSchema(settings: Settings | null, locale: Locale, extras: HotelExtras = {}): Json {
  const rating = extras.rating;
  const prices = (extras.rooms ?? []).map((r) => r.fromPaisa).filter((n) => n > 0);
  const h = settings?.hotel;
  const address = h ? (locale === "ne" ? (h.address.ne ?? h.address.en) : h.address.en) : undefined;
  return {
    "@context": "https://schema.org",
    "@type": "Hotel",
    "@id": absoluteUrl("/#hotel"),
    name: h?.name ?? "Yolmo Hotel",
    url: absoluteUrl(localePath("/", locale)),
    ...(nonEmpty(h?.phone) ? { telephone: h?.phone } : {}),
    ...(nonEmpty(h?.email) ? { email: h?.email } : {}),
    address: {
      "@type": "PostalAddress",
      addressLocality: "Ilam",
      addressRegion: "Koshi Province",
      addressCountry: "NP",
      ...(nonEmpty(address) ? { streetAddress: address } : {}),
    },
    ...(h?.mapLat != null && h.mapLng != null
      ? { geo: { "@type": "GeoCoordinates", latitude: h.mapLat, longitude: h.mapLng } }
      : {}),
    ...hasMap(h),
    ...sameAs(settings),
    ...(h ? { checkinTime: h.checkInTime, checkoutTime: h.checkOutTime } : {}),
    currenciesAccepted: "NPR",
    ...(extras.image ? { image: absoluteUrl(extras.image) } : {}),
    ...(prices.length
      ? { priceRange: `NPR ${formatRupees(Math.min(...prices))}–${formatRupees(Math.max(...prices))} per night` }
      : {}),
    ...(extras.rooms?.length
      ? {
          containsPlace: extras.rooms.map((r) => ({
            "@type": "HotelRoom",
            name: r.name,
            url: absoluteUrl(localePath(`/rooms/${r.slug}`, locale)),
          })),
        }
      : {}),
    ...(rating && rating.count > 0 && rating.average !== null
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: rating.average,
            reviewCount: rating.count,
            bestRating: 5,
          },
        }
      : {}),
  };
}

export function hotelRoomSchema(room: Schemas["RoomType"], locale: Locale): Json {
  return {
    "@context": "https://schema.org",
    "@type": "HotelRoom",
    name: room.name,
    ...described(room.summary),
    url: absoluteUrl(localePath(`/rooms/${room.slug}`, locale)),
    floorSize: { "@type": "QuantitativeValue", value: room.sizeM2, unitCode: "MTK" },
    occupancy: { "@type": "QuantitativeValue", maxValue: room.maxAdults + room.maxChildren },
    bed: room.bedType,
    containedInPlace: { "@id": absoluteUrl("/#hotel") },
    ...(room.images[0] ? { image: room.images.map((i) => i.url) } : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "NPR",
      price: rupees(room.fromPaisa),
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: rupees(room.fromPaisa),
        priceCurrency: "NPR",
        unitText: "night",
      },
    },
  };
}

export function faqPageSchema(faqs: { question: string; answer: string }[]): Json | null {
  const real = faqs.filter((f) => nonEmpty(f.answer));
  if (real.length === 0) return null; // never mark up placeholder answers
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: real.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function touristAttractionSchema(exp: Schemas["Experience"], locale: Locale): Json {
  return {
    "@context": "https://schema.org",
    "@type": "TouristAttraction",
    name: exp.name,
    ...described(exp.summary),
    url: absoluteUrl(localePath(`/experiences/${exp.slug}`, locale)),
    ...(exp.images[0] ? { image: exp.images[0].url } : {}),
    isAccessibleForFree: exp.pricePaisa === 0,
    containedInPlace: { "@type": "Place", name: "Ilam, Nepal" },
  };
}

interface ArticleInput {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  authorName: string;
  cover: { url: string } | null;
}

export function articleSchema(post: ArticleInput, locale: Locale): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    ...described(post.excerpt),
    datePublished: post.publishedAt,
    author: { "@type": "Organization", name: post.authorName },
    publisher: { "@id": absoluteUrl("/#hotel") },
    mainEntityOfPage: absoluteUrl(localePath(`/journal/${post.slug}`, locale)),
    ...(post.cover ? { image: post.cover.url } : {}),
  };
}

/** The last item (the current page) may have no path: Google uses the page URL. */
export function breadcrumbSchema(items: { name: string; path?: string }[], locale: Locale): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      ...(it.path ? { item: absoluteUrl(localePath(it.path, locale)) } : {}),
    })),
  };
}

/** The organisation behind the site + the site itself (sitelinks, brand panel). */
export function organizationSchema(settings: Settings | null): Json[] {
  const h = settings?.hotel;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": absoluteUrl("/#organization"),
      name: h?.name ?? "Yolmo Hotel",
      url: absoluteUrl("/"),
      logo: absoluteUrl("/icon.svg"),
      ...sameAs(settings),
      ...(nonEmpty(h?.email) || nonEmpty(h?.phone)
        ? {
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "reservations",
              ...(nonEmpty(h?.phone) ? { telephone: h?.phone } : {}),
              ...(nonEmpty(h?.email) ? { email: h?.email } : {}),
              availableLanguage: ["en", "ne"],
            },
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": absoluteUrl("/#website"),
      name: h?.name ?? "Yolmo Hotel",
      url: absoluteUrl("/"),
      inLanguage: ["en", "ne"],
      publisher: { "@id": absoluteUrl("/#organization") },
    },
  ];
}

/** The hotel restaurant (dining page). Opening hours from the dining settings, Nepal time. */
export function restaurantSchema(settings: Settings | null, locale: Locale): Json {
  const d = settings?.dining;
  const meals = d ? [d.breakfast, d.lunch, d.dinner] : [];
  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    "@id": absoluteUrl("/#restaurant"),
    name: `${settings?.hotel.name ?? "Yolmo Hotel"} restaurant`,
    url: absoluteUrl(localePath("/dining", locale)),
    containedInPlace: { "@id": absoluteUrl("/#hotel") },
    acceptsReservations: true,
    address: { "@type": "PostalAddress", addressLocality: "Ilam", addressCountry: "NP" },
    ...(meals.length
      ? {
          openingHoursSpecification: meals.map((m) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
            opens: m.from,
            closes: m.to,
          })),
        }
      : {}),
  };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Open BBQ nights as a recurring event (only when BBQ nights are set). */
export function bbqEventSchema(
  settings: Settings | null,
  locale: Locale,
  name: string,
  description: string,
): Json | null {
  const d = settings?.dining;
  if (!d || d.bbqNights.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name,
    description,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: { "@id": absoluteUrl("/#hotel") },
    url: absoluteUrl(localePath("/dining", locale)),
    eventSchedule: {
      "@type": "Schedule",
      repeatFrequency: "P1W",
      byDay: d.bbqNights.map((n) => `https://schema.org/${DAYS[n] ?? "Saturday"}`),
      startTime: d.dinner.from,
      endTime: d.dinner.to,
      scheduleTimezone: "Asia/Kathmandu",
    },
    organizer: { "@id": absoluteUrl("/#organization") },
  };
}

/** Published, real guest reviews only — never written or edited by us (SEO_GEO_AEO §3). */
export function reviewSchemas(reviews: Schemas["Review"][]): Json[] {
  return reviews.map((r) => ({
    "@context": "https://schema.org",
    "@type": "Review",
    itemReviewed: { "@id": absoluteUrl("/#hotel") },
    author: { "@type": "Person", name: r.author },
    reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 },
    ...(r.title ? { name: r.title } : {}),
    reviewBody: r.body,
    // No datePublished: the public review data has the stay date, not when the review was written.
  }));
}
