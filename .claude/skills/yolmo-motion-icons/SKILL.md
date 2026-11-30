---
name: yolmo-motion-icons
description: Use for any animation, transition, scroll effect, smooth scrolling, carousel motion, Lottie, or icon work on Yolmo Hotel — Motion (framer), GSAP ScrollTrigger, Lenis, Embla, dotLottie, Lucide and lucide-animated icons. Keeps motion smooth on low-end phones and accessible.
---
# Motion & icons
Language: **drift, settle, steep** (see `docs/DESIGN_SYSTEM.md §6`). Smooth on a 4 GB Android over 4G is the bar.

## Which tool
- **Motion** (`motion/react`) → anything React state drives: hover/press, menus, sheets, accordions, page transitions,
  shared-element (`layoutId`), number rolls, list reorder in admin.
- **GSAP + ScrollTrigger** → scroll-linked or timeline storytelling: hero intro + scrub, Magic of Ilam pinned section,
  gallery reveal. Max 3 per site. Never for simple hovers.
- **Lenis** → smooth scroll on public pages only.
- **dotLottie** → 2–3 custom illustrations (tea steam, success). Never for icons.
- **Embla** → every carousel. Don't hand-roll drag logic.
- **Lucide** → all icons; lucide-animated components for the few hover-animated ones.

## Setup patterns
```tsx
// app/[locale]/(site)/providers.tsx — "use client"
import { LazyMotion, domAnimation, MotionConfig } from "motion/react";
import { ReactLenis } from "lenis/react";
export function SiteProviders({ children }: { children: React.ReactNode }) {
  const reduce = usePrefersReducedMotion();
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 260, damping: 30 }}>
      <LazyMotion features={domAnimation} strict>
        {reduce ? children : <ReactLenis root options={{ lerp: 0.1, smoothWheel: true }}>{children}</ReactLenis>}
      </LazyMotion>
    </MotionConfig>
  );
}
```
- Use `m.div` (not `motion.div`) under `LazyMotion strict` to keep bundles small.
- GSAP only inside client components loaded with `next/dynamic` for the sections that need it; register plugins once;
  use `useGSAP(() => {...}, { scope: ref })` so everything is cleaned up on unmount/route change.
- Sync Lenis + ScrollTrigger: `lenis.on('scroll', ScrollTrigger.update)` and drive Lenis from `gsap.ticker`
  (`gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0)`). One RAF loop, no jitter.
- Call `ScrollTrigger.refresh()` after images/fonts load and on locale change.
- Stop Lenis when a dialog/sheet opens (`lenis.stop()` / `start()`), and add `data-lenis-prevent` to scrollable panels and Embla viewports.
- `gsap.matchMedia()` for different desktop/mobile timelines; on `(prefers-reduced-motion: reduce)` create nothing.

## Performance rules
- Animate only `transform`, `opacity`, `filter` (blur ≤ 8px, and not on large areas on mobile).
- `will-change` only during the animation, never globally. No animating `backdrop-filter` values.
- Hero video: muted, playsInline, `preload="metadata"`, poster = LCP image, AV1/H.264 sources, ≤ 2.5 MB, paused when off-screen
  (IntersectionObserver) and replaced by the poster on Save-Data / slow connections.
- Lottie and GSAP load after LCP (dynamic import, `ssr: false`, IntersectionObserver).
- Budget: motion libraries ≤ 45 KB gz on the home route, 0 KB GSAP on routes that don't use it. Check with `@next/bundle-analyzer`.
- Test in Chrome DevTools with 4× CPU slowdown: no long tasks > 50 ms during scroll; INP < 150 ms.

## Accessibility
- `MotionConfig reducedMotion="user"`; GSAP and Lenis are skipped entirely with reduced motion.
- Nothing auto-plays longer than 5 s without a pause control (hero video gets a pause button).
- Motion never hides content from screen readers; pinned sections still read top-to-bottom in DOM order.
- Focus must never land on an element that's animating off-screen.

## Icons
- `import { Wifi } from "lucide-react"` (named imports only — tree-shaken). Wrap in `<Icon>` that sets size tokens (16/20/24/32),
  `strokeWidth={1.5}`, `aria-hidden`, and requires a label prop when icon-only.
- Animated icons: copy the needed lucide-animated components into `src/components/icons/animated/`; trigger on parent hover/focus via
  the component's controls; static icon with reduced motion.
- Amenity → icon map in one file; never pick icons ad hoc in pages. No emoji as icons. No mixing icon sets.

## Review checklist (attach a short screen recording to the PR)
smooth at 4× CPU slowdown · reduced motion verified · no layout shift (CLS) from animations · works with keyboard ·
nothing animates on every section · bundle budget met.
