import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookingBar } from "@/components/booking/booking-bar";
import { amenityIcons, isAmenityKey } from "@/components/icons/amenities";
import { JsonLd } from "@/components/seo/json-ld";
import { RoomGrid } from "@/components/sections/grids";
import { PageHeader } from "@/components/sections/page-header";
import { RoomGallery } from "@/components/sections/room-gallery";
import { Tag } from "@/components/ui/chip";
import { PriceTag } from "@/components/ui/price-tag";
import { api } from "@/lib/api/server";
import { asLocale } from "@/lib/locale";
import { placeholder } from "@/lib/placeholder-images";
import { formatNPR } from "@/lib/money";
import { metaText, pageMetadata } from "@/lib/seo/metadata";
import { hotelRoomSchema } from "@/lib/seo/schema";

type Params = Promise<{ locale: string; slug: string }>;

// Room pages render on first request and are cached (ISR); new rooms appear without a rebuild.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  const room = await api.room(slug, locale);
  if (!room) return {};
  const img = room.images[0];
  const t = await getTranslations({ locale, namespace: "room" });
  const fallback = t("metaFallback", {
    name: room.name,
    size: room.sizeM2,
    guests: room.maxAdults + room.maxChildren,
    price: formatNPR(room.fromPaisa, locale),
  });
  return pageMetadata({
    locale,
    path: `/rooms/${slug}`,
    title: `${room.name} · Ilam`,
    description: metaText(room.summary, fallback),
    ...(img ? { image: { url: img.url, alt: img.alt, width: img.width, height: img.height } } : {}),
  });
}

export default async function RoomPage({ params }: { params: Params }) {
  const { locale: l, slug } = await params;
  const locale = asLocale(l);
  setRequestLocale(locale);
  const [room, rooms, settings] = await Promise.all([api.room(slug, locale), api.rooms(locale), api.settings()]);
  if (!room) notFound();
  const t = await getTranslations("room");
  const c = await getTranslations("common");
  const r = await getTranslations("rooms");
  const am = await getTranslations("amenities");
  const ui = await getTranslations("ui");

  const images = room.images.length > 0 ? room.images : [placeholder("suite", room.name)];
  const others = (rooms?.data ?? []).filter((x) => x.slug !== room.slug).slice(0, 3);

  return (
    <>
      <JsonLd data={[hotelRoomSchema(room, locale)]} />
      <PageHeader
        title={room.name}
        intro={room.summary}
        crumbs={{
          label: c("breadcrumb"),
          items: [{ label: c("home"), href: "/" }, { label: r("title"), href: "/rooms" }, { label: room.name }],
        }}
      >
        <PriceTag
          className="mt-6"
          size="lg"
          amountPaisa={room.fromPaisa}
          prefix={c("from")}
          unit={c("perNight")}
          note={ui("priceNote")}
        />
      </PageHeader>

      <div className="container-site flex flex-col gap-16 pb-(--section-y)">
        <RoomGallery
          images={images}
          labels={{
            gallery: t("gallery", { name: room.name }),
            open: t.raw("openPhoto") as string,
            close: t("closePhoto"),
            prev: t("prevPhoto"),
            next: t("nextPhoto"),
          }}
        />

        <div className="grid gap-12 lg:grid-cols-[1fr_22rem]">
          <div className="flex flex-col gap-10">
            {room.description && <p className="text-lead measure">{room.description}</p>}
            <section aria-labelledby="in-room">
              <h2 id="in-room" className="text-h3">
                {t("inRoom")}
              </h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                <li>
                  <Tag>{`${String(room.sizeM2)} m²`}</Tag>
                </li>
                <li>
                  <Tag>{room.bedType}</Tag>
                </li>
                <li>
                  <Tag>{c("upTo", { n: room.maxAdults + room.maxChildren })}</Tag>
                </li>
                {room.amenities.filter(isAmenityKey).map((k) => (
                  <li key={k}>
                    <Tag icon={amenityIcons[k]}>{am(k)}</Tag>
                  </li>
                ))}
              </ul>
            </section>
            {settings && (
              <section aria-labelledby="good-to-know">
                <h2 id="good-to-know" className="text-h3">
                  {t("goodToKnow")}
                </h2>
                <ul className="text-ink mt-4 flex list-disc flex-col gap-2 ps-5">
                  <li>{t("checkIn", { time: settings.hotel.checkInTime })}</li>
                  <li>{t("checkOut", { time: settings.hotel.checkOutTime })}</li>
                  <li>{t("taxes", { vat: settings.tax.vatPercent, service: settings.tax.serviceChargePercent })}</li>
                </ul>
              </section>
            )}
          </div>
          <aside aria-labelledby="book-room" className="lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
            <h2 id="book-room" className="text-h4">
              {t("ctaTitle")}
            </h2>
            <p className="text-cloud-slate mt-2 mb-4">{t("ctaBody")}</p>
            <BookingBar className="md:grid-cols-1" />
          </aside>
        </div>

        {others.length > 0 && (
          <section aria-labelledby="other-rooms">
            <h2 id="other-rooms" className="text-h3 mb-6">
              {t("otherRooms")}
            </h2>
            <RoomGrid rooms={others} />
          </section>
        )}
      </div>
    </>
  );
}
