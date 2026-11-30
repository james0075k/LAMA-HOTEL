---
name: yolmo-seo-geo-aeo
description: Use for metadata, structured data (JSON-LD schema.org), sitemaps, robots, hreflang, Open Graph images, llms.txt, FAQ content, journal articles, internal linking, Core Web Vitals, or anything meant to help Yolmo Hotel rank on Google and be quoted by AI assistants.
---
# SEO · GEO · AEO
Plan: `docs/SEO_GEO_AEO.md`. Apply on every page you build, not just in Phase 7.

## Per-page checklist
- [ ] `generateMetadata`: title ≤ 60 ch with "Ilam" where natural, description ≤ 155, canonical, alternates en/ne/x-default, OG image.
- [ ] One h1. Answer-first intro (40–60 words) that would make sense quoted alone.
- [ ] Question-shaped H2s where users actually ask questions.
- [ ] JSON-LD via `src/lib/seo/schema.ts` helpers only (Hotel on all, plus page-specific type). Rendered in a `<script type="application/ld+json">` from the server.
- [ ] Facts are specific: numbers, distances, times, prices, names. Same NAP as `Setting.contact`.
- [ ] 3+ internal links to related rooms/experiences/guides with descriptive anchor text.
- [ ] Images: descriptive alt in EN/NE, width/height set, AVIF/WebP.
- [ ] Included in sitemap with lastmod; excluded routes are noindex.

## Schema helpers to keep in sync with data
hotelSchema, hotelRoomSchema(+Offer), restaurantSchema, faqPageSchema, touristAttractionSchema, eventSchema,
articleSchema, breadcrumbSchema, aggregateRating (only from published real reviews — never invent ratings).
Snapshot-test each helper; validate in Google Rich Results Test before marking Phase 7 done.

## llms.txt
Generated from DB at request time (cached 1h): one-paragraph summary, location + how to get there, rooms with price ranges,
experiences, dining, policies, contact, and canonical URLs. Plain markdown, factual, no marketing fluff.

## Content rules
Write for people first; no keyword stuffing; Nepali pages are translated by a human reviewer before indexing
(keep `ne` pages noindex until reviewed: flag in Setting).
