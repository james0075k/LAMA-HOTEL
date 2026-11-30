"use client";

import { CalendarCheck, Users, Wallet } from "lucide-react";
import { MotionConfig } from "motion/react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { FormLayout, FormSection } from "@/components/admin/form-layout";
import { StatCard } from "@/components/admin/stat-card";
import { amenityIcons, type AmenityKey } from "@/components/icons/amenities";
import {
  ArrowRightIcon,
  CalendarIcon,
  CopyCheckIcon,
  LeafIcon,
  MenuIcon,
  MessageIcon,
  SuccessIcon,
} from "@/components/icons/animated";
import { GsapSection, type GsapSceneContext } from "@/components/motion/gsap-section";
import { Drift, MistReveal, NumberRoll } from "@/components/motion/primitives";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ReducedMotionOverride } from "@/hooks/use-prefers-reduced-motion";
import { useHoverActive } from "@/hooks/use-hover-active";
import { formatNPR } from "@/lib/money";
import { SgLabel, SgSection } from "./sg-section";

const PRICES = [1_250_000, 2_870_000, 1_640_000];

function IconDemo({ name, children }: { name: string; children: (active: boolean) => React.ReactNode }) {
  const { active, bind } = useHoverActive();
  return (
    <button
      type="button"
      {...bind}
      className="rounded-card border-hairline bg-surface text-tea-shade hover:bg-wash flex flex-col items-center gap-2 border p-4 text-xs"
    >
      {children(active)}
      {name}
    </button>
  );
}

/** One gentle scroll story: the photo eases in scale and the fog thickens while the section passes. */
function heroScrub({ gsap, root }: GsapSceneContext) {
  const photo = root.querySelector("[data-photo]");
  const fog = root.querySelector("[data-fog]");
  gsap.fromTo(
    photo,
    { scale: 1 },
    {
      scale: 1.08,
      ease: "none",
      scrollTrigger: { trigger: root, start: "top bottom", end: "bottom top", scrub: true },
    },
  );
  gsap.fromTo(
    fog,
    { opacity: 0.2 },
    {
      opacity: 0.7,
      ease: "none",
      scrollTrigger: { trigger: root, start: "top center", end: "bottom top", scrub: true },
    },
  );
}

export function SgMotion() {
  const t = useTranslations("styleguide");
  const am = useTranslations("amenities");
  const locale = useLocale() === "ne" ? "ne" : "en";
  const [reduced, setReduced] = useState(false);
  const [priceIdx, setPriceIdx] = useState(0);
  const [successKey, setSuccessKey] = useState(0);

  return (
    <>
      <ReducedMotionOverride.Provider value={reduced ? true : null}>
        <MotionConfig reducedMotion={reduced ? "always" : "user"}>
          <SgSection id="motion" title={t("sections.motion")}>
            <div className="mb-10 flex flex-wrap items-center gap-4">
              <Chip
                pressed={reduced}
                onClick={() => {
                  setReduced((v) => !v);
                }}
              >
                {t("motion.reduced")}
              </Chip>
              {reduced && <p className="text-cloud-slate text-sm">{t("motion.reducedOn")}</p>}
            </div>

            <div
              className={
                reduced
                  ? "grid gap-8 md:grid-cols-2 [&_*]:!animate-none [&_*]:!transition-none"
                  : "grid gap-8 md:grid-cols-2"
              }
            >
              <div>
                <SgLabel>{t("motion.reveal")}</SgLabel>
                <MistReveal key={String(reduced)} className="rounded-card border-hairline bg-surface border p-6">
                  <p className="text-h4 font-display text-tea-shade">{t("type.h2")}</p>
                  <p className="text-cloud-slate mt-2">{t("motion.revealBody")}</p>
                </MistReveal>
              </div>

              <div>
                <SgLabel>{t("motion.numberRoll")}</SgLabel>
                <div className="rounded-card border-hairline bg-surface flex items-center justify-between gap-4 border p-6">
                  <NumberRoll
                    value={PRICES[priceIdx] ?? 0}
                    format={(n) => formatNPR(n, locale)}
                    className="text-h3 font-display text-tea-shade"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setPriceIdx((i) => (i + 1) % PRICES.length);
                    }}
                  >
                    {t("motion.changePrice")}
                  </Button>
                </div>
              </div>

              <div>
                <SgLabel>{t("motion.drift")}</SgLabel>
                <div className="rounded-card bg-tea-shade relative h-40 overflow-hidden">
                  <Drift seconds={12} className="absolute -inset-x-1/3 inset-y-0">
                    <div className="from-mist/50 size-full bg-radial to-transparent to-60% blur-xl" />
                  </Drift>
                </div>
              </div>

              <div>
                <SgLabel>{t("motion.icons")}</SgLabel>
                <div className="grid grid-cols-4 gap-2">
                  <IconDemo name="arrow">{(a) => <ArrowRightIcon active={a} size={24} />}</IconDemo>
                  <IconDemo name="menu">{(a) => <MenuIcon active={a} size={24} />}</IconDemo>
                  <IconDemo name="copy">{(a) => <CopyCheckIcon active={a} size={24} />}</IconDemo>
                  <IconDemo name="calendar">{(a) => <CalendarIcon active={a} size={24} />}</IconDemo>
                  <IconDemo name="message">{(a) => <MessageIcon active={a} size={24} />}</IconDemo>
                  <IconDemo name="leaf">{(a) => <LeafIcon active={a} size={24} />}</IconDemo>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccessKey((k) => k + 1);
                    }}
                    className="rounded-card border-hairline bg-surface text-terrace hover:bg-wash col-span-2 flex flex-col items-center gap-2 border p-4 text-xs"
                  >
                    <SuccessIcon key={successKey} size={32} />
                    {t("motion.success")}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-12">
              <SgLabel>{t("motion.lottie")}</SgLabel>
              <p className="text-cloud-slate measure">{t("motion.lottieBody")}</p>
            </div>
          </SgSection>

          <GsapSection
            key={String(reduced)}
            scene={heroScrub}
            className="rounded-glass container-site mb-16 overflow-hidden"
            aria-labelledby="sg-gsap"
          >
            <div className="rounded-glass relative isolate flex min-h-[70svh] items-end overflow-hidden p-8">
              <Image
                data-photo=""
                src="/placeholder/dining-pavilion.webp"
                alt={t("sample.altDining")}
                fill
                sizes="(min-width: 1280px) 1280px, 100vw"
                className="-z-20 object-cover will-change-transform"
              />
              <div
                data-fog=""
                aria-hidden
                className="bg-mist/40 absolute inset-0 -z-10 opacity-20 backdrop-blur-[2px]"
              />
              <div className="on-photo max-w-xl">
                <h2 id="sg-gsap" className="text-h2 text-on-photo">
                  {t("motion.gsap")}
                </h2>
                <p className="mt-2">{t("motion.gsapBody")}</p>
              </div>
            </div>
          </GsapSection>
        </MotionConfig>
      </ReducedMotionOverride.Provider>

      <SgSection id="icons" title={t("sections.icons")}>
        <SgLabel>{t("icons.amenities")}</SgLabel>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(Object.keys(amenityIcons) as AmenityKey[]).map((key) => {
            const Glyph = amenityIcons[key];
            return (
              <li
                key={key}
                className="rounded-card border-hairline bg-surface text-tea-shade flex flex-col items-center gap-2 border p-4 text-center text-sm"
              >
                <Glyph aria-hidden className="text-terrace size-6" strokeWidth={1.5} />
                {am(key)}
              </li>
            );
          })}
        </ul>
      </SgSection>

      <SgSection id="admin" title={t("sections.admin")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label={t("admin.arrivals")} value="6" icon={CalendarCheck} />
          <StatCard
            label={t("admin.occupancy")}
            value="72%"
            icon={Users}
            change={{ text: t("admin.up"), trend: "up" }}
          />
          <StatCard label={t("admin.revenue")} value={formatNPR(184_500_000, locale)} icon={Wallet} />
        </div>
        <div className="rounded-card border-hairline bg-surface mt-8 border p-6">
          <FormLayout
            title={t("admin.formTitle")}
            description={t("admin.formDescription")}
            onSubmit={(e) => {
              e.preventDefault();
            }}
            actions={
              <>
                <Button variant="ghost">{t("admin.cancel")}</Button>
                <Button type="submit" variant="solid">
                  {t("admin.save")}
                </Button>
              </>
            }
          >
            <FormSection title={t("admin.section")} description={t("admin.sectionBody")}>
              <Field label={t("admin.rate")}>{(p) => <Input {...p} inputMode="numeric" defaultValue="12500" />}</Field>
            </FormSection>
          </FormLayout>
        </div>
      </SgSection>
    </>
  );
}
