import { describe, expect, it, vi } from "vitest";
import { mailtoHref, telHref, viberHref, whatsappHref } from "@/lib/contact";
import { localePath, pageMetadata } from "@/lib/seo/metadata";
import { faqPageSchema, hotelRoomSchema, hotelSchema } from "@/lib/seo/schema";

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
  },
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
    const h = hotelSchema(settings, "en", { count: 0, average: null });
    expect(h).toMatchSnapshot();
    expect(h).not.toHaveProperty("telephone");
    expect(h).not.toHaveProperty("aggregateRating");
    expect(JSON.stringify(h)).not.toContain("[[TODO");
  });

  it("Hotel: adds aggregateRating only from real published reviews", () => {
    expect(hotelSchema(settings, "en", { count: 12, average: 4.8 }).aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.8,
      reviewCount: 12,
      bestRating: 5,
    });
  });

  it("HotelRoom with an NPR offer in rupees", () => {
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
    expect(hotelRoomSchema(room, "en")).toMatchSnapshot();
  });

  it("FAQPage skips placeholder answers and returns null when none are real", () => {
    expect(faqPageSchema([{ question: "Q?", answer: "[[TODO: owner's answer]]" }])).toBeNull();
    expect(faqPageSchema([{ question: "Q?", answer: "Yes." }])?.mainEntity).toHaveLength(1);
  });
});
