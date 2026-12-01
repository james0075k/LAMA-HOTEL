import type { ExperienceCategory, PrismaClient } from "../generated/prisma/client";
import { FAQS, POSTS } from "./editorial";
import type { PasswordHasher } from "../lib/password";

/*
 * Seed data for a fresh database. Idempotent (upserts by natural key), so it is safe to run again.
 *
 * Content voice rule: never invent facts. Anything the owner hasn't confirmed in docs/OPEN_QUESTIONS.md
 * is a visible [[TODO: …]] placeholder — names and structure come from the client brief; numbers
 * (prices, sizes, durations) are PLACEHOLDERS to replace before launch.
 */

const T = (what: string) => `[[TODO: ${what}]]`;
const L = (en: string, ne?: string) => (ne ? { en, ne } : { en });

export const PLACEHOLDER_NOTE =
  "Seeded room prices, sizes, durations and experience prices are placeholders — replace them in /admin before launch.";

const roomTypes = [
  {
    slug: "garden-room",
    name: L("Garden room", "बगैंचा कोठा"),
    summary: L(`Windows over the tea rows. ${T("confirm view")}`),
    description: L(T("room description from the owner")),
    sizeM2: 28,
    maxAdults: 2,
    maxChildren: 1,
    bedType: "King or twin",
    view: "Tea garden",
    amenities: ["wifi", "gardenView", "teaKettle", "heater"],
    baseRatePaisa: 900_000,
    sortOrder: 1,
    rooms: ["101", "102", "103", "104"],
  },
  {
    slug: "terrace-room",
    name: L("Terrace room", "टेरेस कोठा"),
    summary: L(`A private terrace for morning tea. ${T("confirm")}`),
    description: L(T("room description from the owner")),
    sizeM2: 34,
    maxAdults: 2,
    maxChildren: 1,
    bedType: "King",
    view: "Mountain",
    amenities: ["wifi", "mountainView", "balcony", "teaKettle", "heater"],
    baseRatePaisa: 1_250_000,
    sortOrder: 2,
    rooms: ["201", "202", "203"],
  },
  {
    slug: "kanchenjunga-suite",
    name: L("Kanchenjunga suite", "कञ्चनजङ्घा सुइट"),
    summary: L(`Our largest room, facing the high peaks on clear mornings. ${T("confirm view")}`),
    description: L(T("suite description from the owner")),
    sizeM2: 52,
    maxAdults: 3,
    maxChildren: 2,
    bedType: "King",
    view: "Kanchenjunga",
    amenities: ["wifi", "kanchenjungaView", "balcony", "bathtub", "fireplace", "teaKettle"],
    baseRatePaisa: 2_200_000,
    sortOrder: 3,
    rooms: ["301", "302"],
  },
];

/** The eight experiences from the client brief ("Things to do in Ilam"). Partner vs hotel-run is unconfirmed. */
const experiences: {
  slug: string;
  name: { en: string; ne?: string };
  category: ExperienceCategory;
  isHotelRun: boolean;
  durationMin: number;
  pricePaisa: number;
  maxGuests: number;
}[] = [
  {
    slug: "tea-tasting",
    name: L("Tea tasting", "चिया स्वाद"),
    category: "TEA",
    isHotelRun: true,
    durationMin: 60,
    pricePaisa: 150_000,
    maxGuests: 8,
  },
  {
    slug: "tea-masterclass",
    name: L("Tea masterclass", "चिया मास्टरक्लास"),
    category: "TEA",
    isHotelRun: true,
    durationMin: 120,
    pricePaisa: 350_000,
    maxGuests: 6,
  },
  {
    slug: "cheese-tasting",
    name: L("Cheese tasting", "चिज स्वाद"),
    category: "CHEESE",
    isHotelRun: false,
    durationMin: 60,
    pricePaisa: 150_000,
    maxGuests: 10,
  },
  {
    slug: "tea-factory-visit",
    name: L("Tea factory visit", "चिया कारखाना भ्रमण"),
    category: "TEA",
    isHotelRun: false,
    durationMin: 120,
    pricePaisa: 200_000,
    maxGuests: 12,
  },
  {
    slug: "cheese-factory-visit",
    name: L("Cheese factory visit", "चिज कारखाना भ्रमण"),
    category: "CHEESE",
    isHotelRun: false,
    durationMin: 120,
    pricePaisa: 200_000,
    maxGuests: 12,
  },
  {
    slug: "tea-garden-walk",
    name: L("Tea garden walk", "चिया बगान पदयात्रा"),
    category: "NATURE",
    isHotelRun: true,
    durationMin: 90,
    pricePaisa: 100_000,
    maxGuests: 10,
  },
  {
    slug: "waterfall-forest-walk",
    name: L("Waterfall and forest walk", "झरना र वन पदयात्रा"),
    category: "NATURE",
    isHotelRun: false,
    durationMin: 180,
    pricePaisa: 250_000,
    maxGuests: 8,
  },
  {
    slug: "cycling-buddha-park",
    name: L("Cycling to the Buddha park", "बुद्ध पार्कसम्म साइकल यात्रा"),
    category: "CULTURE",
    isHotelRun: false,
    durationMin: 180,
    pricePaisa: 300_000,
    maxGuests: 8,
  },
];

/** Approved signature lines (yolmo-content-voice). */
const content = [
  {
    page: "home",
    key: "hero.title",
    value: L("Wake up above the tea gardens of Ilam.", "इलामका चिया बगानमाथि ब्युँझनुहोस्।"),
  },
  {
    page: "tea-lounge",
    key: "intro.title",
    value: L("Taste the hills, one flush at a time.", "एक फ्लसपछि अर्को, पहाडको स्वाद।"),
  },
  {
    page: "magic-of-ilam",
    key: "intro.title",
    value: L(
      "Mist in the morning, tea by noon, Kanchenjunga if you're lucky.",
      "बिहान हुस्सु, दिउँसो चिया, भाग्य भए कञ्चनजङ्घा।",
    ),
  },
];

export interface SeedOptions {
  ownerEmail: string;
  ownerPassword: string;
  ownerName?: string;
  /**
   * Local dev / E2E only: daily demo sessions for every experience over the next `days` days (10:00 and 15:00 Nepal
   * time, 8 places). Real session times come from staff in /admin — never seeded in production.
   */
  demoSlots?: { from: Date; days: number };
}

export interface SeedReport {
  roomTypes: number;
  rooms: number;
  experiences: number;
  faqs: number;
  ownerCreated: boolean;
  demoSlots: number;
}

export async function seed(prisma: PrismaClient, hasher: PasswordHasher, opts: SeedOptions): Promise<SeedReport> {
  if (opts.ownerPassword.length < 12 || /change-?me/i.test(opts.ownerPassword)) {
    throw new Error("SEED_OWNER_PASSWORD must be 12+ characters and not a placeholder.");
  }
  const email = opts.ownerEmail.trim().toLowerCase();
  const existingOwner = await prisma.user.findUnique({ where: { email } });
  if (!existingOwner) {
    await prisma.user.create({
      data: {
        email,
        name: opts.ownerName ?? "Hotel owner",
        role: "OWNER",
        passwordHash: await hasher.hash(opts.ownerPassword),
      },
    });
  }

  let rooms = 0;
  for (const { rooms: numbers, ...rt } of roomTypes) {
    const type = await prisma.roomType.upsert({ where: { slug: rt.slug }, create: rt, update: {} });
    for (const number of numbers) {
      await prisma.room.upsert({ where: { number }, create: { number, roomTypeId: type.id }, update: {} });
      rooms++;
    }
    await prisma.ratePlan.upsert({
      where: { roomTypeId_code: { roomTypeId: type.id, code: "flex-bb" } },
      create: {
        roomTypeId: type.id,
        code: "flex-bb",
        name: L("Flexible, breakfast included", "लचिलो, बिहानको खाना सहित"),
        refundable: true,
        breakfastIncluded: true,
        cancellationDays: 3,
      },
      update: {},
    });
  }

  for (const [i, e] of experiences.entries()) {
    await prisma.experience.upsert({
      where: { slug: e.slug },
      create: {
        ...e,
        summary: L(T(`one-line summary for ${e.name.en.toLowerCase()}`)),
        body: L(T(`full description, times and what's included for ${e.name.en.toLowerCase()}`)),
        sortOrder: i,
      },
      update: {},
    });
  }

  // FAQs: add the ones that don't exist yet (by English question) — never touch questions staff have edited.
  const existing = await prisma.faq.findMany({ select: { id: true, question: true, answer: true } });
  const have = new Set(existing.map((f) => (f.question as { en?: string }).en));
  // A question whose answer is still the seeded placeholder gets the written answer — nobody has written one yet,
  // so nothing staff typed is replaced.
  for (const f of existing) {
    const seeded = FAQS.find((s) => s.q.en === (f.question as { en?: string }).en);
    const stillPlaceholder = JSON.stringify(f.answer).includes("[[TODO");
    if (seeded && stillPlaceholder && !seeded.a.en.includes("[[TODO")) {
      await prisma.faq.update({ where: { id: f.id }, data: { answer: seeded.a } });
    }
  }
  const missingFaqs = FAQS.filter((f) => !have.has(f.q.en));
  if (missingFaqs.length) {
    await prisma.faq.createMany({
      data: missingFaqs.map((f) => ({
        question: f.q,
        answer: f.a,
        category: f.category,
        sortOrder: (FAQS.indexOf(f) + 1) * 10,
      })),
    });
  }
  const existingFaqs = existing.length;

  // Cornerstone guides as DRAFTS: the owner reviews and publishes them (never overwritten once they exist).
  for (const post of POSTS) {
    await prisma.post.upsert({
      where: { slug: post.slug },
      create: {
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body,
        authorName: "Yolmo Hotel",
        publishedAt: null,
      },
      update: {},
    });
  }

  for (const c of content) {
    await prisma.contentBlock.upsert({
      where: { page_key: { page: c.page, key: c.key } },
      create: c,
      update: {},
    });
  }

  let demoSlots = 0;
  if (opts.demoSlots) {
    const all = await prisma.experience.findMany({ select: { id: true } });
    const startDay = opts.demoSlots.from.toISOString().slice(0, 10);
    for (let d = 0; d < opts.demoSlots.days; d++) {
      const day = new Date(Date.parse(`${startDay}T00:00:00Z`) + d * 86_400_000).toISOString().slice(0, 10);
      for (const time of ["10:00", "15:00"]) {
        const startsAt = new Date(`${day}T${time}:00+05:45`);
        const r = await prisma.experienceSlot.createMany({
          data: all.map((e) => ({ experienceId: e.id, startsAt, capacity: 8 })),
          skipDuplicates: true,
        });
        demoSlots += r.count;
      }
    }
  }

  return {
    demoSlots,
    roomTypes: roomTypes.length,
    rooms,
    experiences: experiences.length,
    faqs: existingFaqs + missingFaqs.length,
    ownerCreated: !existingOwner,
  };
}
