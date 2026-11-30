"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Drift } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { GlassPanel } from "@/components/ui/glass-panel";
import { WeatherChip } from "@/components/ui/weather-chip";

/** Hero demo: photo under the transparent header, drifting fog, the three glass tones. */
export function SgHero() {
  const t = useTranslations("styleguide");
  const ui = useTranslations("ui");
  return (
    <section className="relative isolate -mt-(--header-h) flex min-h-[88svh] items-end overflow-hidden">
      <Image
        src="/placeholder/terraces-mist.webp"
        alt={t("sample.altTerraces")}
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      {/* Fog: two soft layers drifting in opposite directions (transform only). */}
      <Drift seconds={48} className="absolute -inset-x-1/4 top-1/4 -z-10 h-1/2">
        <div className="from-mist/45 size-full bg-radial to-transparent to-70% blur-2xl" />
      </Drift>
      <Drift seconds={64} reverse className="absolute -inset-x-1/4 top-0 -z-10 h-1/3">
        <div className="from-mist/30 size-full bg-radial to-transparent to-70% blur-3xl" />
      </Drift>
      {/* Text protection so contrast never depends on the photo alone */}
      <div aria-hidden className="from-ink/70 via-ink/20 absolute inset-0 -z-10 bg-linear-to-t to-transparent" />

      <div className="container-site flex flex-col gap-8 pt-32 pb-12 md:pb-16">
        <div className="on-photo flex max-w-3xl flex-col gap-4">
          <WeatherChip tone="photo" format={({ temp, kind }) => ui("weather.line", { temp, kind })} className="w-fit" />
          <h1 className="text-display text-on-photo">{t("hero.title")}</h1>
          <p className="text-lead measure">{t("hero.body")}</p>
          <div className="flex flex-wrap gap-3">
            <Button>{t("buttons.primary")}</Button>
            <Button variant="glass">{t("buttons.glass")}</Button>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <GlassPanel tone="light" className="p-5">
            {t("hero.glassLight")}
          </GlassPanel>
          <GlassPanel tone="dark" className="p-5">
            {t("hero.glassDark")}
          </GlassPanel>
          <GlassPanel tone="tea" className="p-5">
            {t("hero.glassTea")}
          </GlassPanel>
        </div>
      </div>
    </section>
  );
}
