import type { Schemas } from "@/lib/api/server";
import { absoluteUrl, localePath, type Locale } from "./metadata";

/*
 * JSON-LD builders (schema.org). One helper per type; pages render them with <JsonLd>.
 * Only facts we actually have: empty contact fields are omitted, ratings come only from published real reviews.
 */

type Json = Record<string, unknown>;
type Settings = Schemas["PublicSettings"];

const rupees = (paisa: number) => (paisa / 100).toFixed(2);
const nonEmpty = (v: string | null | undefined) => (v && !v.includes("[[TODO") ? v : undefined);

export function hotelSchema(settings: Settings | null, locale: Locale, rating?: Schemas["ReviewSummary"] | null): Json {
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
    ...(h ? { checkinTime: h.checkInTime, checkoutTime: h.checkOutTime } : {}),
    currenciesAccepted: "NPR",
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
    description: room.summary,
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
    description: exp.summary,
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
    description: post.excerpt,
    datePublished: post.publishedAt,
    author: { "@type": "Organization", name: post.authorName },
    publisher: { "@id": absoluteUrl("/#hotel") },
    mainEntityOfPage: absoluteUrl(localePath(`/journal/${post.slug}`, locale)),
    ...(post.cover ? { image: post.cover.url } : {}),
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[], locale: Locale): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: absoluteUrl(localePath(it.path, locale)),
    })),
  };
}
