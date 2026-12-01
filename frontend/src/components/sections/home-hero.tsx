"use client";

import { Pause, Play } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BookingBar } from "@/components/booking/booking-bar";
import { GsapSection, type GsapSceneContext } from "@/components/motion/gsap-section";
import { Drift } from "@/components/motion/primitives";
import { WeatherChip } from "@/components/ui/weather-chip";
import type { Img } from "@/lib/placeholder-images";
import { cn } from "@/lib/utils";

/**
 * The signature moment (DESIGN_SYSTEM §1): photo (video slot ready for real footage), drifting fog,
 * CSS intro (fog parts → glass booking bar settles last) and, from 768px, a GSAP scroll scrub (photo eases to 1.08,
 * fog thickens). Everything is visible without JS and with reduced motion.
 */
const HERO_SCRUB_MEDIA = "(min-width: 768px)";

function heroScene({ gsap, root, mm }: GsapSceneContext) {
  // Desktop/tablet scroll scrub only (GsapSection media query): phones never download GSAP. The intro (fog parts,
  // booking bar settles) is CSS so it plays with the first paint instead of whenever GSAP arrives. The headline (LCP
  // element) never animates.
  const q = gsap.utils.selector(root);
  // Same query as the section's `media`, so the scrub also reverts if the window narrows after loading.
  mm.add(HERO_SCRUB_MEDIA, () => {
    gsap.to(q("[data-hero-media]"), {
      scale: 1.08,
      ease: "none",
      scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
    });
    gsap.to(q("[data-fog]"), {
      opacity: 0.9,
      ease: "none",
      scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
    });
  });
}

export function HomeHero({ title, lead, image }: { title: string; lead: string; image: Img }) {
  const t = useTranslations("home");
  const ui = useTranslations("ui");
  const [fogPaused, setFogPaused] = useState(false);

  return (
    <GsapSection scene={heroScene} media={HERO_SCRUB_MEDIA} className="-mt-(--header-h)" aria-labelledby="home-title">
      <div className="relative isolate flex min-h-[100svh] items-end overflow-hidden">
        <div data-hero-media className="absolute inset-0 -z-20 will-change-transform">
          <Image
            src={image.url}
            alt={image.alt}
            fill
            priority
            fetchPriority="high"
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <div className={cn("absolute inset-0 -z-10", fogPaused && "[&_*]:[animation-play-state:paused]")}>
          <Drift seconds={48} className="absolute -inset-x-1/4 top-1/4 h-1/2">
            <div
              data-fog
              className="from-mist/45 size-full animate-[fog-part_1.6s_var(--ease-mist)] bg-radial to-transparent to-70% blur-2xl"
            />
          </Drift>
          <Drift seconds={64} reverse className="absolute -inset-x-1/4 top-0 h-1/3">
            <div
              data-fog
              className="from-mist/30 size-full animate-[fog-part_1.6s_var(--ease-mist)_150ms_backwards] bg-radial to-transparent to-70% blur-3xl"
            />
          </Drift>
        </div>
        <div aria-hidden className="from-ink/75 via-ink/20 absolute inset-0 -z-10 bg-linear-to-t to-transparent" />

        <div className="container-site flex flex-col gap-8 pt-36 pb-10 md:pb-14">
          <div className="on-photo flex max-w-3xl flex-col gap-4">
            {/* Space reserved: the chip appears after a network call and must not push the headline down (CLS). */}
            <div className="min-h-9">
              <WeatherChip
                tone="photo"
                format={({ temp, kind }) => ui("weather.line", { temp, kind })}
                className="w-fit"
              />
            </div>
            <h1 id="home-title" className="text-display text-on-photo">
              <span className="block">{title}</span>
            </h1>
            <p className="text-lead measure">{lead}</p>
          </div>
          <div data-hero-bar className="animate-[settle-up_900ms_var(--ease-mist)_300ms_backwards]">
            <BookingBar onPhoto />
          </div>
        </div>

        {/* WCAG 2.2.2: continuous motion needs a pause control. */}
        <button
          type="button"
          onClick={() => {
            setFogPaused((p) => !p);
          }}
          aria-pressed={fogPaused}
          aria-label={fogPaused ? t("playFog") : t("pauseFog")}
          className="glass text-on-photo reduced-motion:hidden absolute end-4 top-[calc(var(--header-h)+1rem)] inline-flex size-11 items-center justify-center rounded-full shadow-none [--glass-bg:var(--glass-dark-bg)] [--glass-border:var(--glass-dark-border)]"
        >
          {fogPaused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
        </button>
      </div>
    </GsapSection>
  );
}
