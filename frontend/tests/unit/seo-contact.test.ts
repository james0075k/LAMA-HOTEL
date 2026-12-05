import { describe, expect, it, vi } from "vitest";
import {
  mailtoHref,
  mapLinks,
  mapTarget,
  parseMapLocation,
  socialLinks,
  telHref,
  viberHref,
  whatsappHref,
} from "@/lib/contact";
import { localePath, metaText, pageMetadata } from "@/lib/seo/metadata";
import {
  articleSchema,
  bbqEventSchema,
  breadcrumbSchema,
  faqPageSchema,
  hotelRoomSchema,
  hotelSchema,
  organizationSchema,
  restaurantSchema,
  reviewSchemas,
  touristAttractionSchema,
} from "@/lib/seo/schema";

describe("contact links", () => {
  it("builds WhatsApp, Viber, tel and mailto links from settings", () => {
    expect(whatsappHref("+977 980-000 0000", "Namaste")).toBe("https://wa.me/9779800000000?text=Namaste");
    expect(viberHref("9779800000000")).toBe("viber://chat?number=%2B9779800000000");
    expect(telHref("+977 98 0000 0000")).toBe("tel:+9779800000000");
    expect(mailtoHref("stay@yolmohotel.com")).toBe("mailto:stay@yolmohotel.com");
  });

  it("never links empty or placeholder values", () => {
    expect(whatsappHref("")).toBeNull();
    expect(whatsappHref("[[TODO: phone]]")).toBeNull();
    expect(telHref("12")).toBeNull();
    expect(mailtoHref("not-an-email")).toBeNull();
  });
});

describe("map", () => {
  const hotel = {
    name: "Yolmo Hotel",
    address: "Ward 4, Barbote Road, Ilam 57300",
    mapLat: null,
    mapLng: null,
    mapZoom: 16,
  };

  it("points at the saved pin first — exact, at the saved zoom", () => {
    expect(mapTarget({ ...hotel, mapLat: 26.9105, mapLng: 87.9236 })).toEqual({
      source: "pin",
      query: "26.9105,87.9236",
      zoom: 16,
    });
  });

  it("without a pin, points at the hotel's address (Google finds the listing or the street)", () => {
    expect(mapTarget(hotel)).toEqual({
      source: "address",
      query: "Yolmo Hotel, Ward 4, Barbote Road, Ilam 57300",
      zoom: 16,
    });
    // One coordinate alone is not a pin.
    expect(mapTarget({ ...hotel, mapLat: 26.9 }).source).toBe("address");
    // Multi-line addresses become one line.
    expect(mapTarget({ ...hotel, address: "Ward 4\nIlam" }).query).toBe("Yolmo Hotel, Ward 4, Ilam");
  });

  it("falls back to Ilam town when the address is still a placeholder or missing", () => {
    expect(mapTarget({ ...hotel, address: "[[TODO: address]], Ilam" })).toMatchObject({ source: "town", zoom: 13 });
    expect(mapTarget(null)).toMatchObject({ source: "town", zoom: 13 });
  });

  it("embeds the target; 'open' prefers the hotel's own Google Maps place link", () => {
    const m = mapLinks({ query: "26.9105,87.9236", zoom: 16, placeUrl: "https://maps.app.goo.gl/AbC" });
    expect(m.embed).toBe("https://www.google.com/maps?q=26.9105%2C87.9236&z=16&output=embed");
    expect(m.open).toBe("https://maps.app.goo.gl/AbC");
    expect(mapLinks({ query: "Yolmo Hotel, Ilam", zoom: 15 }).open).toBe(
      "https://www.google.com/maps/search/?api=1&query=Yolmo%20Hotel%2C%20Ilam",
    );
  });

  it("never uses a non-https or non-Google place link (defence in depth: the API validates too)", () => {
    for (const placeUrl of ["javascript:alert(1)", "https://evil.example/x"]) {
      expect(mapLinks({ query: "1,2", zoom: 15, placeUrl }).open).toContain("google.com/maps/search");
    }
  });

  it.each([
    ["26.9105, 87.9236", { lat: 26.9105, lng: 87.9236 }],
    ["26.9105,87.9236", { lat: 26.9105, lng: 87.9236 }],
    ["https://www.google.com/maps/place/Yolmo/@26.9105,87.9236,17z/data=!3m1", { lat: 26.9105, lng: 87.9236 }],
    [
      "https://www.google.com/maps/place/Yolmo/@26.91,87.92,17z/data=!4m6!3d26.9107!4d87.9241",
      { lat: 26.9107, lng: 87.9241 },
    ],
    ["https://maps.google.com/?q=26.9105,87.9236", { lat: 26.9105, lng: 87.9236 }],
    ["https://www.google.com/maps/search/?api=1&query=-33.86%2C151.2", { lat: -33.86, lng: 151.2 }],
  ])("reads the pin from %s", (input, expected) => {
    expect(parseMapLocation(input)).toEqual(expected);
  });

  it("returns null when there is no pin to read (short links, text, out-of-range numbers)", () => {
    expect(parseMapLocation("https://maps.app.goo.gl/AbCdEf123")).toBeNull();
    expect(parseMapLocation("Ilam bazaar")).toBeNull();
    expect(parseMapLocation("95, 200")).toBeNull();
  });
});

describe("social links", () => {
  it("lists only https links on each platform's own domain, in a fixed order", () => {
    const links = socialLinks({
      facebook: "https://www.facebook.com/yolmo",
      instagram: "https://instagram.com/yolmo",
      tiktok: "",
      youtube: "javascript:alert(1)",
      tripadvisor: "https://www.tripadvisor.com/Hotel_Review-x",
      googleReviews: "https://notgoogle.example/r",
    });
    expect(links.map((l) => l.key)).toEqual(["instagram", "facebook", "tripadvisor"]);
    expect(links[0]).toMatchObject({ label: "Instagram", href: "https://instagram.com/yolmo" });
    expect(socialLinks(null)).toEqual([]);
  });
});

describe("metadata", () => {
  it("prefixes Nepali paths only", () => {
    expect(localePath("/", "en")).toBe("/");
    expect(localePath("/", "ne")).toBe("/ne");
    expect(localePath("/rooms", "ne")).toBe("/ne/rooms");
  });

  it("sets canonical + en/ne/x-default alternates and trims long descriptions", () => {
    const m = pageMetadata({ locale: "ne", path: "/rooms", title: "Rooms", description: "x".repeat(200) });
    expect(m.alternates?.canonical).toBe("http://localhost:3000/ne/rooms");
    expect(m.alternates?.languages).toEqual({
      en: "http://localhost:3000/rooms",
      ne: "http://localhost:3000/ne/rooms",
      "x-default": "http://localhost:3000/rooms",
    });
    expect((m.description ?? "").length).toBeLessThanOrEqual(155);
  });

  it("is noindex outside production, and Nepali stays noindex until reviewed", async () => {
    expect(pageMetadata({ locale: "en", path: "/", title: "t", description: "d" }).robots).toEqual({
      index: false,
      follow: true,
    });
    vi.stubEnv("NEXT_PUBLIC_ENV", "production");
    vi.resetModules();
    const { pageMetadata: prodMeta } = await import("@/lib/seo/metadata");
    expect(prodMeta({ locale: "en", path: "/", title: "t", description: "d" }).robots).toEqual({
      index: true,
      follow: true,
    });
    expect(prodMeta({ locale: "ne", path: "/", title: "t", description: "d" }).robots).toEqual({
      index: false,
      follow: true,
    });
    expect(prodMeta({ locale: "en", path: "/book", title: "t", description: "d", noindex: true }).robots).toEqual({
      index: false,
      follow: false,
    });
    vi.unstubAllEnvs();
  });
});

const settings = {
  hotel: {
    name: "Yolmo Hotel",
    phone: "",
    whatsapp: "",
    email: "stay@yolmohotel.com",
    address: { en: "[[TODO: address]], Ilam" },
    mapLat: null,
    mapLng: null,
    checkInTime: "14:00",
    checkOutTime: "11:00",
    phone2: "",
    mapZoom: 15,
    mapPlaceUrl: "",
  },
  social: { facebook: "", instagram: "", tiktok: "", youtube: "", tripadvisor: "", googleReviews: "" },
  tax: { vatPercent: 13, serviceChargePercent: 10 },
  dining: {
    breakfast: { from: "07:00", to: "10:00" },
    lunch: { from: "12:00", to: "15:00" },
    dinner: { from: "18:30", to: "21:30" },
    bbqNights: [5, 6],
  },
};

describe("JSON-LD", () => {
  it("Hotel: omits unknown facts, never invents a rating", () => {
    const h = hotelSchema(settings, "en", { rating: { count: 0, average: null } });
    expect(h).toMatchSnapshot();
    expect(h).not.toHaveProperty("telephone");
    expect(h).not.toHaveProperty("aggregateRating");
    expect(JSON.stringify(h)).not.toContain("[[TODO");
  });

  it("Hotel: adds aggregateRating only from real published reviews", () => {
    expect(hotelSchema(settings, "en", { rating: { count: 12, average: 4.8 } }).aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.8,
      reviewCount: 12,
      bestRating: 5,
    });
  });

  it("HotelRoom with an NPR offer in rupees", () => {
    expect(hotelRoomSchema(room, "en")).toMatchSnapshot();
  });

  it("Hotel: price range and rooms from real room data", () => {
    const h = hotelSchema(settings, "en", {
      rooms: [room, { ...room, slug: "suite", name: "Suite", fromPaisa: 2_400_000 }],
    });
    expect(h.priceRange).toBe("NPR 12,500–24,000 per night");
    expect(h.containsPlace).toEqual([
      { "@type": "HotelRoom", name: "Garden room", url: "http://localhost:3000/rooms/garden-room" },
      { "@type": "HotelRoom", name: "Suite", url: "http://localhost:3000/rooms/suite" },
    ]);
  });

  it("Hotel + Organization: sameAs lists the saved social profiles; hasMap is the hotel's place link", () => {
    const withSocial = {
      ...settings,
      hotel: { ...settings.hotel, mapPlaceUrl: "https://maps.app.goo.gl/AbC" },
      social: {
        ...settings.social,
        instagram: "https://instagram.com/yolmo",
        tripadvisor: "https://www.tripadvisor.com/Hotel_Review-x",
        youtube: "javascript:alert(1)",
      },
    };
    const h = hotelSchema(withSocial, "en");
    expect(h.sameAs).toEqual(["https://instagram.com/yolmo", "https://www.tripadvisor.com/Hotel_Review-x"]);
    expect(h.hasMap).toBe("https://maps.app.goo.gl/AbC");
    expect(organizationSchema(withSocial)[0]).toMatchObject({ sameAs: h.sameAs });
    expect(hotelSchema(settings, "en")).not.toHaveProperty("sameAs");
    expect(hotelSchema(settings, "en")).not.toHaveProperty("hasMap");
  });

  it("Organization + WebSite (no placeholder contacts)", () => {
    expect(organizationSchema(settings)).toMatchSnapshot();
  });

  it("Restaurant with opening hours from the dining settings", () => {
    expect(restaurantSchema(settings, "ne")).toMatchSnapshot();
  });

  it("BBQ nights as a weekly Event, none when there are no BBQ nights", () => {
    expect(bbqEventSchema(settings, "en", "Open BBQ", "Fridays and Saturdays")).toMatchSnapshot();
    expect(bbqEventSchema({ ...settings, dining: { ...settings.dining, bbqNights: [] } }, "en", "x", "y")).toBeNull();
  });

  it("Reviews: one Review per published guest review, rated out of 5", () => {
    expect(
      reviewSchemas([
        {
          id: "r1",
          author: "Asha",
          body: "Lovely mornings.",
          country: "NP",
          rating: 5,
          source: "DIRECT",
          stayedAt: "2026-03-01T00:00:00.000Z",
          title: "Calm",
        },
      ]),
    ).toMatchSnapshot();
  });

  it("TouristAttraction, Article and BreadcrumbList", () => {
    expect(
      touristAttractionSchema(
        {
          slug: "tea-tasting",
          name: "Tea tasting",
          summary: "Taste four flushes",
          body: "",
          category: "TEA",
          durationMin: 90,
          pricePaisa: 150_000,
          maxGuests: 8,
          isHotelRun: true,
          images: [],
        },
        "en",
      ),
    ).toMatchSnapshot();
    expect(
      articleSchema(
        {
          slug: "ilam-tea-seasons",
          title: "Ilam tea seasons",
          excerpt: "When to come",
          publishedAt: "2026-03-01T00:00:00.000Z",
          authorName: "Yolmo Hotel",
          cover: null,
        },
        "en",
      ),
    ).toMatchSnapshot();
    const crumbs = breadcrumbSchema(
      [{ name: "Home", path: "/" }, { name: "Rooms", path: "/rooms" }, { name: "Garden room" }],
      "ne",
    );
    expect(crumbs).toMatchSnapshot();
    // The current page has no URL (Google uses the page's own).
    expect((crumbs.itemListElement as { item?: string }[])[2]?.item).toBeUndefined();
  });
});

const room = {
  slug: "garden-room",
  name: "Garden room",
  summary: "Over the tea rows",
  description: "",
  sizeM2: 28,
  maxAdults: 2,
  maxChildren: 1,
  bedType: "King",
  view: "Tea garden",
  amenities: [],
  fromPaisa: 1_250_000,
  images: [],
};

describe("FAQPage", () => {
  it("skips placeholder answers and returns null when none are real", () => {
    expect(faqPageSchema([{ question: "Q?", answer: "[[TODO: owner's answer]]" }])).toBeNull();
    expect(faqPageSchema([{ question: "Q?", answer: "Yes." }])?.mainEntity).toHaveLength(1);
  });
});

describe("metaText", () => {
  it("removes placeholder fragments and keeps the rest of the text intact", () => {
    expect(metaText("Windows over the tea rows. [[TODO: confirm view]]", "Garden room at Yolmo Hotel in Ilam.")).toBe(
      "Windows over the tea rows. Garden room at Yolmo Hotel in Ilam.",
    );
  });
  it("uses the factual fallback when the text is only a placeholder", () => {
    expect(metaText("[[TODO: one-line summary]]", "Tea tasting in Ilam with Yolmo Hotel.")).toBe(
      "Tea tasting in Ilam with Yolmo Hotel.",
    );
  });
  it("keeps a real description of 50+ characters as it is", () => {
    const real = "Wake up above the tea gardens of Ilam in a quiet room with a view.";
    expect(metaText(real, "fallback")).toBe(real);
  });
});
