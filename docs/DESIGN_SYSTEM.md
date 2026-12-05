# Design System — "Mist over the tea rows"

## 1. Idea
Ilam mornings: fog rolling off emerald tea terraces, a cup of golden first-flush, rhododendron
red on the ridgelines, Kanchenjunga showing through for ten minutes at dawn.
The site should feel like that morning: **calm, layered, misty, warm-gold light.**

The client asked for **glassmorphism**. We use it with intent: glass = mist. Frosted panels only
ever sit **on top of photography or video**, never on flat colour, so the blur always has something
real to soften. That's what will make it look premium instead of "template glass".

**Signature moment (spend boldness here only):** the home hero — full-bleed slow video of the tea
terraces, a soft fog layer drifting across (CSS/WebGL-free, two blurred PNG layers with a slow
transform), and the glass booking bar resting on it. Everything below is quieter and disciplined.

What we take from Four Seasons Maldives (structure, not look): collection slider with large
image cards; "The Magic of …" destination story; "Things to do" grid; FAQ accordion with
"What makes … unique?"; sticky check-rates button; generous whitespace; minimal nav.

## 2. Colour tokens
| Token | Hex | Use |
|---|---|---|
| `--tea-shade` | `#1E3A2C` | Primary brand, footer, headings on light |
| `--terrace` | `#3F6B4E` | Secondary green, hovers, icons |
| `--mist` | `#EEF2EF` | Page background (cool mist white, not cream) |
| `--first-flush` | `#C8A15A` | Accent: CTAs, prices, focus ring, small details only |
| `--rhododendron` | `#A8323E` | Rare: "last 2 rooms", sale tags, errors |
| `--cloud-slate` | `#58666B` | Body text secondary |
| `--ink` | `#16211B` | Body text |
| Glass light | `rgba(238,242,239,0.14)` + border `rgba(255,255,255,0.28)` | Panels over photos |
| Glass dark | `rgba(22,33,27,0.38)` + border `rgba(255,255,255,0.12)` | Panels over bright photos |

All text/background pairs must pass WCAG AA (4.5:1 body, 3:1 large). Gold on mist fails for small
text → gold is for fills with `--ink` text, never for body copy.

## 3. Typography
- **Display:** *Gloock* (Google Fonts) — sharp, high-contrast, tea-label feel. Headlines only.
- **Text/UI:** *Figtree* — warm, very legible on phones.
- **Nepali (Devanagari):** *Mukta* — loaded only on `/ne` routes.
- Scale (1.25 minor third, 16px base): 12.8 · 16 · 20 · 25 · 31.25 · 39 · 48.8 · 61 · 76 (hero, clamp()).
- Body line-height 1.6, headings 1.1–1.2, measure 60–72ch. Sentence case everywhere.
  No all-caps eyebrow labels, no single italic word in headlines, no "→" on every button.
- `next/font` with `display: swap`, subset latin + devanagari.

## 4. Glass rules (the "mist" component) — liquid glass, iOS-style (2026-12-04)
Source: `@utility glass` in `frontend/src/styles/globals.css`, tokens in `tokens.css`. Use `<GlassPanel>` or the
`glass` variants of Button / IconButton / Badge — never hand-roll `backdrop-filter`.
| Layer | How | Token |
|---|---|---|
| Vibrancy | `backdrop-filter: blur(16px) saturate(180%)` — the photo glows through | `--glass-blur`, `--glass-saturate` |
| Tint | tone colour (light 14 % · dark 38 % · tea 55 %) | `--glass-bg` per tone |
| Sheen | faint top-down white gradient (7 % → 0 by 50 %; kept low for AA) | `--glass-sheen` |
| Specular rim | `::before`, 1px masked gradient, bright top-left + bottom-right | `--glass-rim` |
| Inner light | `::after`, inset highlights; lights up while a glass button is pressed | `--glass-inner-light`, `--glass-press` |
| Depth | drop shadow only (so `shadow-none` removes depth but keeps the edge light) | `--shadow-glass` |

Fallbacks: no `backdrop-filter` → opaque tea `--glass-fallback`; no CSS masks → no rim (never a filled box);
`prefers-reduced-transparency` → `--glass-opaque`, no blur; forced colours → plain border, no pseudo-elements.
Performance: one `backdrop-filter` per surface, pseudo-elements have no filters, the blur is never animated.
No SVG displacement "refraction" — Chromium-only and too slow on low-end phones.
`.glass` gets `position: relative` from the base layer (needed by the pseudo-elements); `fixed`/`absolute` utilities win.

Where glass is allowed: header over hero, booking bar, collection-slider captions, room-gallery
overlay, experience card captions over photos, mobile bottom "Check rates" bar, admin login over photo.
Where it's NOT: body sections, forms on flat backgrounds, admin tables, text-heavy content.
Max 3 glass surfaces visible at once. Never stack glass on glass.

## 5. Shape, space, elevation
- Radius scale is **hierarchical**: 6px (inputs, chips) · 14px (cards) · 28px (glass panels, hero media) · full (pills).
- Spacing 4px base: 4 8 12 16 24 32 48 64 96 128. Section padding: 96px desktop / 56px mobile.
- Grid: 12 col, 1280 max content, 24px gutters; full-bleed media breaks out of the grid.
- Shadows only on glass and floating elements; cards on mist use a 1px `--terrace` 12% border instead.

## 6. Motion & icons
Full rules and code patterns: `.claude/skills/yolmo-motion-icons`. Summary:

**Motion language: "drift, settle, steep."** Things drift in like fog, settle softly, and nothing bounces or spins.
- Easing tokens: `--ease-mist: cubic-bezier(0.22, 1, 0.36, 1)` (out-quint) for entrances; `--ease-steep: cubic-bezier(0.65, 0, 0.35, 1)`
  for transitions between states. Springs (Motion): `{ type: "spring", stiffness: 260, damping: 30 }` — no visible overshoot.
- Durations: 150ms (hover/press) · 250ms (menus, accordions) · 450ms (sheets, page transitions) · 900–1400ms (hero only).

**Where motion lives**
| Moment | Library | Effect |
|---|---|---|
| Home hero load | GSAP timeline | Fog layers drift across, headline lines rise and unblur, glass booking bar settles last |
| Scroll through hero | GSAP ScrollTrigger (scrub) | Video scales 1→1.08, fog thickens, header turns solid |
| "The Magic of Ilam" | GSAP ScrollTrigger (pin, 3 steps) | Pinned photo crossfades: tea culture → waterfall walk → Buddha park cycling |
| Collections slider | Embla + Motion | Drag with momentum, active card scales 1.0 / others 0.94, caption glass fades in |
| Page transitions | Motion `AnimatePresence` | 200ms mist crossfade (opacity + 4px blur) |
| Menus, sheets, dialogs, accordions, tabs | Motion / Radix | Response motion only |
| Room gallery | Motion `layoutId` | Thumbnail expands into lightbox (shared element) |
| Prices, totals | Motion | Number rolls when dates change |
| Booking confirmed | dotLottie | Tea steam rising from a cup, plays once |
| Whole public site | Lenis | Smooth, slightly weighted scroll (`lerp: 0.1`); disabled on touch-heavy sliders, modals, admin |

Rules: one orchestrated moment per page at most; no fade-up on every section; animate only `transform`, `opacity`,
`filter`; never animate layout-affecting properties in scroll handlers; reduced motion = video poster, static fog,
no Lenis, no pinning, instant transitions (content and order unchanged).

**Icons:** Lucide only, 1.5px stroke, sizes 16 / 20 / 24 / 32, `currentColor`, always `aria-hidden` with a visible or
`sr-only` label. Hover-animated icons (lucide-animated) only on: nav items, primary CTAs, amenity chips on hover,
copy/share buttons, success states. Amenity icons map lives in `src/components/icons/amenities.ts` (wifi → Wifi,
mountain view → Mountain, tea → CupSoda/Coffee, heater → Heater, balcony → Fence, parking → SquareParking …).

## 7. Core components (build in Phase 2, show on `/styleguide`)
Button (primary gold / secondary outline / ghost / glass), IconButton, Link, Input, Select, DateRangePicker
(Nepali BS calendar toggle!), GuestStepper, Chip, Badge, Accordion (FAQ), Tabs, Dialog, Sheet (mobile),
Toast, Tooltip, Skeleton, GlassPanel, MediaCard, CollectionSlider, RoomCard, ExperienceCard, PriceTag
(NPR/USD/INR switch), RatingStars, ReviewCard, Header (transparent→solid on scroll), MobileNav,
StickyBookBar, Footer, Breadcrumbs, SectionIntro, MapEmbed, WeatherChip (live Ilam temp), Gallery/Lightbox.
Admin: DataTable, StatCard, Calendar grid (rooms × dates), FormLayout, ImageUploader, RichTextEditor (Tiptap).

## 8. Page section map (from the client PDF)
| Client note | Section / page |
|---|---|
| "Yolmo Hotel Collections — Room types / Tea lounge & tasting / Private dining & event" + "image sliding" | Home `CollectionSlider` (3 large swipeable cards) |
| "Room types" | `/rooms` + `/rooms/[slug]` (gallery, size, bed, view, amenities, rate plans, book) |
| "Tea testing" (= tasting) | `/tea-lounge` — House of Ilam tea lounge, masterclass booking with slots |
| "The Magic of the Ilam" | Home band + `/magic-of-ilam` — tea culture, waterfall & forest walks, cycling to Buddha park, tea & cheese factories |
| "Things to do in Ilam" | `/experiences` grid: tea tasting, masterclass, cheese tasting, tea factory, cheese factory, waterfall, tea garden, Buddha park |
| "Dining" | `/dining`: breakfast, lunch & dinner, open BBQ |
| "Fax" (= FAQ) | `/faq` + FAQ block on home, with FAQPage schema |

## 9. Responsive
Design mobile first at 360px; check 390, 768, 1024, 1280, 1440, 1920. Touch targets ≥ 44px.
Mobile: bottom sticky "Check rates" glass bar, full-screen sheet booking, swipe galleries.

## 10. Phase 2 build decisions (2026-11-30)
**Design plan (as built):**
1. Palette = §2 tokens, unchanged; plus `--color-surface` (white) for cards and hairline tokens (terrace at 20% / 40%).
2. Type = Gloock (headlines) · Figtree (text/UI) · Mukta (Nepali, not preloaded); minor-third scale with `clamp()` for h1–display.
3. Layout = 1280 container, 12-col thinking, 56/96px section rhythm (`section-y`), mobile first at 360.
4. Signature moment = the hero: full-bleed photo, two drifting fog layers (CSS transform only), glass on the photo only.
5. Glass = three tones: light, dark, and **tea** (deeper tint) for any glass that carries body text.
6. Shape = 6 inputs/chips · 14 cards · 28 glass/hero · pill buttons.
7. Motion language = drift (fog, entrances), settle (springs without overshoot), steep (state changes); one reveal per section max.
8. Motion stack = Motion (`LazyMotion strict`, `m.*`) · Lenis (single RAF loop, handed to `gsap.ticker` only while a GSAP scene lives) ·
   GSAP loaded lazily per section · dotLottie lazy.
9. Icons = Lucide 1.5px only; amenity map in one file; 7 hover-animated icons written in the lucide-animated pattern.
10. Proof = `/styleguide` (noindex, 404 on production) with every component, state, motion demo and a reduced-motion toggle.

**Stitch vs this document — conflicts and how they were resolved**
| Topic | Stitch | Decision | Why |
|---|---|---|---|
| Fonts | Newsreader + Plus Jakarta Sans | **Gloock + Figtree + Mukta** (this doc) | Phase prompt and brand decision; Gloock gives the tea-label character; Mukta covers Devanagari |
| Card surface | white containers | **Adopted** (`--color-surface`) | Stitch is clearly better: white on mist separates cards without shadows |
| Input height | 48px | **Adopted** | Better touch target than the 44px minimum |
| Button radius | 10px | **Pill** (this doc) | Hierarchy: 6 / 14 / 28 / pill keeps controls distinct from cards |
| Glass opacity | 45–60% tints | **Kept 14% / 38% + added Stitch's 55% "tea" tone** | Light glass looks like mist; the tea tone guarantees AA where glass carries text |
| Bottom tab bar (Explore / Suites / …) | app-style nav | **Not used** → sticky "Check rates" bar | Duplicates the header menu; the one bottom action should convert |
| Invented facts (altitude, helipad, USD prices, staff names) | placeholder copy | **Dropped** | Content voice: never invent facts → `[[TODO: fact]]` |
| Focus ring | — (this doc: 2px gold) | **Gold + inner tea-shade ring** | Gold alone on mist is ~2:1 and fails WCAG 1.4.11; accessibility wins |

**Engineering notes learned in Phase 2**
- `cn()` uses `extendTailwindMerge` with our tokens. Plain tailwind-merge treats `text-body` (size) and `text-mist` (colour) as
  one group and drops one — that made dark button labels invisible. Regression test in `tests/unit/cn.test.ts`.
- Components that react to reduced motion must render the **same element type** in both modes; swapping elements after
  hydration remounts the content (caught by E2E). `[data-mist]` is forced visible by CSS for reduced motion and `<noscript>`.
- The transparent header is only allowed on routes that really have a hero (`overlayRoutes`); axe caught white-on-mist on `/`.
- Raw colours are blocked by `scripts/check-tokens.mjs` (part of `pnpm lint`); unavoidable literals need a `token-ok:` comment.
- Admin DataTable, Calendar grid (rooms × dates), ImageUploader and RichTextEditor (Tiptap) are built in **Phase 6**
  with real data; Phase 2 ships StatCard and FormLayout.
