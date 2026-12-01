# SEO · GEO · AEO plan

**SEO** = rank on Google. **AEO** = be the direct answer (featured snippets, People Also Ask, voice).
**GEO** = be quoted by AI assistants (ChatGPT, Gemini, Perplexity, Google AI Overviews, Claude).

## 1. Target queries (validate with Search Console after launch)
Primary: "hotel in Ilam", "best hotel in Ilam", "luxury hotel Ilam Nepal", "boutique hotel Ilam",
"Ilam tea garden hotel", "Ilam resort". Experience: "tea tasting Ilam", "Ilam tea factory visit",
"things to do in Ilam", "Ilam itinerary 2 days", "best time to visit Ilam", "how to reach Ilam from Kathmandu",
"Kanyam tea garden", "Ilam cheese". Nepali: "इलाम होटल", "इलाममा घुम्ने ठाउँ". India market: "Ilam from Siliguri", "Ilam from Darjeeling".

## 2. Technical SEO (Next.js)
- Only `NEXT_PUBLIC_ENV=production` is indexable; staging + Vercel preview send `noindex` headers and are password-protected,
  so duplicate content never reaches Google.
- `generateMetadata` on every route: unique title (≤ 60 ch), description (≤ 155), canonical, OG + Twitter, `alternates.languages` (en, ne, x-default).
- `sitemap.ts` (all locales, lastmod from DB), `robots.ts` (block /admin, /book, /my-booking, /api).
- Dynamic OG images (`opengraph-image.tsx`) per room/experience/post.
- Clean URLs, breadcrumbs (UI + BreadcrumbList schema), 301 map if an old site exists, custom 404 with booking CTA.
- Core Web Vitals budgets in ARCHITECTURE §8; Lighthouse CI blocks merges below 95.
- Image alt text in both languages from the Media table (admin field is required).

## 3. Structured data (JSON-LD, one helper per type in `src/lib/seo/schema.ts`)
- `Hotel` (LodgingBusiness) on all pages: name, address, geo, telephone, priceRange, starRating, checkinTime, checkoutTime, amenityFeature, petsAllowed, image[], aggregateRating, sameAs (Google, TripAdvisor, Instagram, Facebook), `containsPlace` → HotelRoom.
- `HotelRoom` + `Offer` (priceSpecification in NPR) on room pages.
- `TouristAttraction` / `TouristTrip` on experiences; `Event` for BBQ nights / tea festivals.
- `FAQPage` on /faq and any page with an FAQ block. `Restaurant` + `Menu` on /dining.
- `Review` + `AggregateRating` (only real, published reviews — never fake).
- `Article` on journal posts with author. `Organization`, `WebSite` + `SearchAction`.
- Validate every template in Rich Results Test in Phase 7; add schema snapshot tests.

## 4. AEO — answer-first content
- Every key page opens with a 40–60 word plain answer paragraph, then detail.
- Question-shaped H2s that match real searches: "What makes Yolmo Hotel unique?", "What are the best experiences at Yolmo Hotel?", "How do I get to Ilam from Kathmandu?", "When is the best time for tea in Ilam?", "Is breakfast included?", "Can you arrange a tea factory visit?".
- Tables for comparable facts (room comparison, distances & drive times, season calendar).
- FAQ hub with 30+ Q&As across categories: stay, rooms, dining, tea, getting here, weather, policies.

## 5. GEO — be quotable by AI
- `/llms.txt` (and `/llms-full.txt`) route: plain-text summary of the hotel, rooms, prices, experiences, policies, contacts, key URLs.
- Consistent NAP (name, address, phone) everywhere: site, Google Business Profile, TripAdvisor, Booking.com, Facebook, Instagram.
- Fact-dense, specific statements AIs love: "Yolmo Hotel is a 2-minute walk from <tea estate>, 7 km from Ilam bazaar, 15 km from Kanyam." Real numbers, dates, names.
- Authoritative destination guides in the journal: "2-day Ilam itinerary", "Ilam tea season guide", "Kathmandu to Ilam: flights via Bhadrapur + drive", "Ilam vs Darjeeling for tea lovers". Each with author, date, updated date.
- Earn mentions: Nepal Tourism Board listing, travel bloggers, tea-industry sites, Wikipedia-safe citations (local news coverage).
- Allow reputable AI crawlers in robots (GPTBot, Google-Extended, PerplexityBot, ClaudeBot) — owner decision, default allow.

## 6. Local SEO
Google Business Profile (category Hotel, photos weekly, posts, Q&A seeded, reply to every review),
booking link from GBP to `/book`, Google Hotel Center "free booking links", Bing Places, Apple Business Connect,
consistent citations on Nepali directories. Embed map + "Getting here" page with drive times.

## 6b. As built (Phase 7)
- Facts that aren't confirmed are never published: [[TODO]] answers are hidden from the FAQ page and FAQPage schema;
  [[TODO]] fragments are stripped from meta descriptions, JSON-LD and llms.txt.
- Nepali pages stay noindex and out of the sitemap until docs/NEPALI_REVIEW.md is done → `NEXT_PUBLIC_NE_INDEXABLE=true`.
- Open for the owner: answers to the 15 hotel-specific FAQs, social profile URLs (sameAs), star rating, pet policy,
  Wi-Fi/parking, and publishing the 4 guide drafts after review.
- Launch check (Phase 9): no visible [[TODO]] anywhere on the production site.

## 7. Measure
Search Console + Bing Webmaster (sitemaps submitted), GA4 events (search_availability, begin_checkout,
purchase with value, experience_book, inquiry_submit, whatsapp_click), Clarity heatmaps, monthly report in admin.
