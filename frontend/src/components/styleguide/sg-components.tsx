"use client";

import { Heart, Info, Share2, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { Accordion } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { CollectionSlider } from "@/components/ui/collection-slider";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { Dialog } from "@/components/ui/dialog";
import { ExperienceCard } from "@/components/ui/experience-card";
import { Field } from "@/components/ui/field";
import { Gallery } from "@/components/ui/gallery";
import { GuestStepper } from "@/components/ui/guest-stepper";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { MapEmbed } from "@/components/ui/map-embed";
import { CurrencyProvider, CurrencySwitch } from "@/components/ui/price-tag";
import { RatingStars } from "@/components/ui/rating-stars";
import { ReviewCard } from "@/components/ui/review-card";
import { RoomCard } from "@/components/ui/room-card";
import { SectionIntro } from "@/components/ui/section-intro";
import { Select } from "@/components/ui/select";
import { Sheet } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { TextLink } from "@/components/ui/text-link";
import { toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { SgLabel, SgSection } from "./sg-section";

/** Demo-only display rates (the real ones come from the API in Phase 5). */
const SAMPLE_RATES = { USD: 0.0075, INR: 0.625 };

export function SgComponents() {
  const t = useTranslations("styleguide");
  const ui = useTranslations("ui");
  const am = useTranslations("amenities");
  const [range, setRange] = useState<DateRange | undefined>();
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [views, setViews] = useState<string[]>(["garden"]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const toggleView = (v: string) => {
    setViews((cur) => (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]));
  };
  const img = {
    terraces: { src: "/placeholder/terraces-mist.webp", alt: t("sample.altTerraces"), width: 896, height: 1200 },
    tea: { src: "/placeholder/tea-pour.webp", alt: t("sample.altTea"), width: 1024, height: 1024 },
    dining: { src: "/placeholder/dining-pavilion.webp", alt: t("sample.altDining"), width: 1200, height: 896 },
    suite: { src: "/placeholder/suite-slate.webp", alt: t("sample.altSuite"), width: 1200, height: 896 },
  };

  return (
    <>
      <SgSection id="buttons" title={t("sections.buttons")}>
        <div className="flex flex-col gap-8">
          <div className="flex flex-wrap items-center gap-3">
            <Button>{t("buttons.primary")}</Button>
            <Button variant="solid">{t("buttons.solid")}</Button>
            <Button variant="secondary">{t("buttons.secondary")}</Button>
            <Button variant="ghost">{t("buttons.ghost")}</Button>
            <Button loading>{t("buttons.loading")}</Button>
            <Button disabled>{t("buttons.disabled")}</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">{t("buttons.primary")}</Button>
            <Button size="md">{t("buttons.primary")}</Button>
            <Button size="lg">{t("buttons.primary")}</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <IconButton label={ui("previous")} icon={Share2} />
            <IconButton label={t("sample.badge")} icon={Heart} variant="ghost" />
            <IconButton label={t("forms.filters")} icon={SlidersHorizontal} variant="solid" />
            <TextLink href="/tea-lounge">{t("buttons.link")}</TextLink>
          </div>
        </div>
      </SgSection>

      <SgSection id="forms" title={t("sections.forms")}>
        <CurrencyProvider rates={SAMPLE_RATES}>
          <div className="grid gap-10 lg:grid-cols-2">
            <div className="flex flex-col gap-6">
              <Field label={t("forms.name")} required hint={t("forms.namePlaceholder")}>
                {(p) => <Input {...p} autoComplete="name" />}
              </Field>
              <Field label={t("forms.email")} required error={t("forms.emailError")}>
                {(p) => <Input {...p} type="email" defaultValue="guest@" autoComplete="email" />}
              </Field>
              <Field label={t("forms.country")}>
                {(p) => (
                  <Select
                    {...p}
                    placeholder={t("forms.countryPlaceholder")}
                    options={[
                      { value: "np", label: t("forms.nepal") },
                      { value: "in", label: t("forms.india") },
                      { value: "other", label: t("forms.other") },
                    ]}
                  />
                )}
              </Field>
              <Field label={t("forms.dates")}>
                {(p) => (
                  <DateRangePicker
                    {...p}
                    value={range}
                    onChange={setRange}
                    labels={{
                      placeholder: ui("dates.placeholder"),
                      nights: (n) => ui("dates.nights", { n }),
                      showBs: ui("dates.showBs"),
                      previousMonth: ui("dates.previousMonth"),
                      nextMonth: ui("dates.nextMonth"),
                      done: ui("dates.done"),
                    }}
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-col gap-8">
              <div className="rounded-card border-hairline bg-surface flex flex-col gap-5 border p-5">
                <SgLabel>{t("forms.guests")}</SgLabel>
                <GuestStepper
                  label={ui("guests.adults")}
                  hint={ui("guests.adultsHint")}
                  value={adults}
                  min={1}
                  max={4}
                  onChange={setAdults}
                  incrementLabel={ui("guests.addAdult")}
                  decrementLabel={ui("guests.removeAdult")}
                />
                <GuestStepper
                  label={ui("guests.children")}
                  hint={ui("guests.childrenHint")}
                  value={children}
                  max={3}
                  onChange={setChildren}
                  incrementLabel={ui("guests.addChild")}
                  decrementLabel={ui("guests.removeChild")}
                />
              </div>
              <div>
                <SgLabel>{t("forms.filters")}</SgLabel>
                <div className="flex flex-wrap gap-2">
                  {(["garden", "kanchenjunga", "mountain"] as const).map((v) => (
                    <Chip
                      key={v}
                      pressed={views.includes(v)}
                      onClick={() => {
                        toggleView(v);
                      }}
                    >
                      {am(v === "garden" ? "gardenView" : v === "kanchenjunga" ? "kanchenjungaView" : "mountainView")}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge>{t("sample.badge")}</Badge>
                <Badge tone="gold">{am("breakfast")}</Badge>
                <Badge tone="alert">2</Badge>
                <RatingStars value={4.5} label={ui("ratingLabel", { value: 4.5 })} />
              </div>
              <div className="flex items-center gap-3">
                <CurrencySwitch label={ui("currency")} />
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            <RoomCard
              slug="garden-room"
              name={t("sample.roomName")}
              summary={t("sample.roomSummary")}
              image={img.suite}
              facts={{ size: t("sample.roomSize"), guests: t("sample.roomGuests"), bed: t("sample.roomBed") }}
              amenities={[
                { key: "gardenView", label: am("gardenView") },
                { key: "teaKettle", label: am("teaKettle") },
                { key: "heater", label: am("heater") },
              ]}
              fromPaisa={1_250_000}
              labels={{
                from: ui("from"),
                perNight: ui("perNight"),
                priceNote: ui("priceNote"),
                view: t("sample.view"),
                checkRates: t("buttons.primary"),
              }}
            />
            <ExperienceCard
              slug="tea-tasting"
              title={t("sample.expTitle")}
              summary={t("sample.expSummary")}
              image={img.tea}
              schedule={t("sample.expSchedule")}
              capacity={t("sample.expCapacity")}
              pricePaisa={250_000}
              labels={{ perPerson: ui("perPerson"), book: t("sample.book") }}
            />
            <ReviewCard
              quote={t("sample.reviewQuote")}
              author={t("sample.reviewAuthor")}
              country={t("sample.reviewCountry")}
              rating={5}
              ratingLabel={ui("ratingLabel", { value: 5 })}
              meta={t("sample.reviewMeta")}
            />
          </div>
        </CurrencyProvider>
      </SgSection>

      <SgSection id="overlays" title={t("sections.overlays")}>
        <div className="flex flex-wrap items-center gap-3">
          <Dialog
            open={dialogOpen}
            onOpenChange={setDialogOpen}
            trigger={<Button variant="secondary">{t("overlays.dialog")}</Button>}
            title={t("overlays.dialogTitle")}
            description={t("overlays.dialogBody")}
            footer={
              <>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDialogOpen(false);
                  }}
                >
                  {t("overlays.dialogCancel")}
                </Button>
                <Button
                  onClick={() => {
                    setDialogOpen(false);
                  }}
                >
                  {t("overlays.dialogConfirm")}
                </Button>
              </>
            }
          />
          <Sheet trigger={<Button variant="secondary">{t("overlays.sheet")}</Button>} title={t("overlays.sheetTitle")}>
            <p className="text-cloud-slate">{t("overlays.sheetBody")}</p>
          </Sheet>
          <Button
            variant="secondary"
            onClick={() => toast.success(t("overlays.toastTitle"), { description: t("overlays.toastBody") })}
          >
            {t("overlays.toast")}
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.error(t("overlays.toastErrorTitle"), { description: t("overlays.toastErrorBody") })}
          >
            {t("overlays.toastError")}
          </Button>
          <Tooltip content={t("overlays.tooltipBody")}>
            <Button variant="ghost">
              <Info aria-hidden className="size-4" strokeWidth={1.5} />
              {t("overlays.tooltip")}
            </Button>
          </Tooltip>
        </div>
      </SgSection>

      <SgSection id="disclosure" title={t("sections.disclosure")}>
        <div className="flex flex-col gap-12">
          <Breadcrumbs
            label={t("disclosure.crumbsLabel")}
            items={[
              { label: t("disclosure.home"), href: "/" },
              { label: t("disclosure.rooms"), href: "/rooms" },
              { label: t("disclosure.room") },
            ]}
          />
          <SectionIntro
            as="h3"
            title={t("disclosure.introTitle")}
            intro={t("disclosure.introBody")}
            action={<TextLink href="/experiences">{t("disclosure.introAction")}</TextLink>}
          />
          <Accordion
            headingLevel={3}
            items={[
              { id: "q1", question: t("disclosure.faq1q"), answer: t("disclosure.faq1a") },
              { id: "q2", question: t("disclosure.faq2q"), answer: t("disclosure.faq2a") },
            ]}
          />
          <Tabs
            label={t("disclosure.tabsLabel")}
            tabs={[
              { value: "b", label: t("disclosure.tab1"), content: <p>{t("disclosure.tab1Body")}</p> },
              { value: "l", label: t("disclosure.tab2"), content: <p>{t("disclosure.tab2Body")}</p> },
              { value: "q", label: t("disclosure.tab3"), content: <p>{t("disclosure.tab3Body")}</p> },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-3" aria-busy="true">
            <span className="sr-only">{ui("loading")}</span>
            <Skeleton className="aspect-[3/2]" />
            <Skeleton className="aspect-[3/2]" />
            <Skeleton className="aspect-[3/2]" />
          </div>
        </div>
      </SgSection>

      <SgSection id="cards" title={t("sections.cards")}>
        <CollectionSlider
          label={t("sample.collections")}
          labels={{
            previous: ui("previous"),
            next: ui("next"),
            slide: (n, total) => ui("slide", { n, total }),
          }}
          items={[
            { id: "rooms", title: t("sample.c1"), caption: t("sample.c1cap"), image: img.suite, href: "/rooms" },
            { id: "tea", title: t("sample.c2"), caption: t("sample.c2cap"), image: img.tea, href: "/tea-lounge" },
            {
              id: "dining",
              title: t("sample.c3"),
              caption: t("sample.c3cap"),
              image: img.dining,
              href: "/private-dining-events",
            },
          ]}
        />
      </SgSection>

      <SgSection id="media" title={t("sections.media")}>
        <div className="flex flex-col gap-10">
          <Gallery
            images={[img.terraces, img.suite, img.tea, img.dining, img.suite]}
            openLabel={(n, total) => ui("openPhoto", { n, total })}
          />
          <MapEmbed
            lat={26.9094}
            lng={87.9282}
            title={ui("map.title")}
            address={t("sample.address")}
            labels={{ show: ui("map.show"), open: ui("map.open"), consent: ui("map.consent") }}
          />
        </div>
      </SgSection>
    </>
  );
}
