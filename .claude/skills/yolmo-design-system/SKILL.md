---
name: yolmo-design-system
description: Use for any UI work on Yolmo Hotel — components, pages, layout, colours, typography, glassmorphism, animation, responsive behaviour, dark-over-photo text, or the admin UI look. Ensures every screen follows the "mist over the tea rows" design system.
---
# Design system rules
Source of truth: `docs/DESIGN_SYSTEM.md` (tokens, glass rules, components). Stitch exports in `stitch/exports/` show intent.

## Must
- Use tokens only (`var(--tea-shade)` / Tailwind theme classes). No raw hex in components — CI grep fails on `#[0-9a-f]{3,6}` in `src/components`.
- Glass only over photo/video. Max 3 glass surfaces in view. Always include `@supports` fallback and reduced-transparency rule (use `<GlassPanel>`).
- Gold (`--first-flush`) is for fills/CTAs/prices with ink text — never small gold text on mist.
- Radius by hierarchy: 6 inputs · 14 cards · 28 glass/hero media · full pills.
- Headline font Gloock, everything else Figtree, Mukta for Nepali. Sentence case. Measure ≤ 72ch.
- Motion & icons: follow the `yolmo-motion-icons` skill (Motion, GSAP ScrollTrigger, Lenis, dotLottie, Lucide). Respect `prefers-reduced-motion`.
- UI primitives: shadcn/ui components themed with our tokens; customise them, don't ship the default shadcn look.
- Mobile first. Test 360, 768, 1440. Tap targets ≥ 44px. Visible focus ring (2px gold, 2px offset).
- Images: `next/image`, explicit sizes, alt text from data, `priority` only on LCP image.
- Every interactive component: keyboard operable, correct ARIA, tested.

## Must not (these make it look templated)
- All-caps eyebrow labels above headings · one italic/coloured word in a headline · "01/02/03" numbering on non-sequences ·
  fade-up animation on every section · identical shadowed cards everywhere · "→" glued to every button · cream + terracotta palette.

## Composition patterns
- Section = SectionIntro (H2 + ≤ 2 sentence answer-first intro) + content + optional single CTA.
- Alternate rhythm: full-bleed media → contained text → grid → quiet text band. Avoid three grids in a row.
- Collection slider: Embla, snap, drag, arrow buttons, `aria-roledescription="carousel"`, slide labels "2 of 3", progress bar.
- Prices: `<PriceTag>` handles NPR formatting `NPR 12,500`, optional INR/USD estimate in smaller slate text.

## Admin UI
Same tokens, no glass except login. Dense but calm: 14px base in tables, sticky table headers, clear empty states with an action.
