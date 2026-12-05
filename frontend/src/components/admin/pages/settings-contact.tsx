"use client";

import { ExternalLink, MapPin } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { S } from "@/lib/admin/api";
import {
  googlePlaceLink,
  mapLinks,
  mapTarget,
  parseMapLocation,
  SOCIAL,
  socialLinks,
  type MapTarget,
  type SocialKey,
} from "@/lib/contact";
import { Card } from "../kit";

/* Contact location (map pin) and social profiles — admin → Settings. Everything here shows on the website. */

type Hotel = S["Settings"]["hotel"];
type Social = S["Settings"]["social"];
type Location = Pick<Hotel, "mapLat" | "mapLng" | "mapZoom" | "mapPlaceUrl">;

const ZOOMS = [
  { value: "13", label: "Town — Ilam and around" },
  { value: "15", label: "Streets — recommended" },
  { value: "17", label: "Building — close up" },
];

const SOURCE_TEXT: Record<MapTarget["source"], string> = {
  pin: "The website map points at your pin — exact.",
  address:
    "No pin: the website map looks up the address below. Preview it — if the marker is not on the hotel, set a pin.",
  town: "No pin or address yet: the website map shows Ilam town. Add the address or set a pin.",
};

/** Number input text → number | null ("" clears the pin). */
const toCoord = (raw: string) => (raw.trim() === "" || Number.isNaN(Number(raw)) ? null : Number(raw));

/**
 * Map pin for the contact page. Staff paste whatever Google Maps gives them: a full link or the coordinates.
 * A short "Share" link (maps.app.goo.gl) has no coordinates, so it becomes the "Open in Google Maps" link instead.
 */
export function LocationFields({
  value,
  name,
  address,
  onChange,
}: {
  value: Location;
  /** Hotel name + English address: without a pin, the website map looks these up. */
  name: string;
  address: string;
  onChange: (patch: Partial<Location>) => void;
}) {
  const [paste, setPaste] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const target = mapTarget({ ...value, name, address });
  const links = mapLinks({ query: target.query, zoom: target.zoom, placeUrl: value.mapPlaceUrl });
  const placeError =
    value.mapPlaceUrl && !googlePlaceLink(value.mapPlaceUrl) ? "Paste a https:// link from Google Maps" : undefined;

  const applyPasted = () => {
    const pin = parseMapLocation(paste);
    if (pin) {
      onChange({ mapLat: pin.lat, mapLng: pin.lng });
      setNote({ ok: true, text: `Pin set to ${String(pin.lat)}, ${String(pin.lng)}. Check the preview, then save.` });
      setPaste("");
      return;
    }
    if (googlePlaceLink(paste)) {
      onChange({ mapPlaceUrl: paste.trim() });
      setNote({
        ok: false,
        text: "Saved as the “Open in Google Maps” link, but this short link has no pin. For the pin: in Google Maps, right-click the hotel and click the numbers at the top of the menu to copy them, then paste them here.",
      });
      setPaste("");
      return;
    }
    setNote({ ok: false, text: "No location found. Paste a Google Maps link or coordinates like 26.9105, 87.9236." });
  };

  return (
    <div className="border-hairline flex flex-col gap-4 border-t pt-4">
      <h3 className="text-tea-shade flex items-center gap-2 font-semibold">
        <MapPin aria-hidden className="size-4" strokeWidth={1.5} /> Map on the contact page
      </h3>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field
          label="Paste from Google Maps"
          hint="A Google Maps link to the hotel, or its coordinates (e.g. 26.9105, 87.9236)"
          className="flex-1"
        >
          {(p) => (
            <Input
              {...p}
              value={paste}
              placeholder="https://www.google.com/maps/place/…"
              onChange={(e) => {
                setPaste(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && paste.trim()) {
                  e.preventDefault();
                  applyPasted();
                }
              }}
            />
          )}
        </Field>
        <Button size="sm" variant="secondary" disabled={!paste.trim()} onClick={applyPasted} className="sm:mb-6">
          Use this location
        </Button>
      </div>
      {note && (
        <p role="status" className={note.ok ? "text-terrace text-sm" : "text-cloud-slate text-sm"}>
          {note.text}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Latitude" hint="−90 to 90 · Ilam ≈ 26.9">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={value.mapLat ?? ""}
              onChange={(e) => {
                onChange({ mapLat: toCoord(e.target.value) });
              }}
            />
          )}
        </Field>
        <Field label="Longitude" hint="−180 to 180 · Ilam ≈ 87.9">
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              value={value.mapLng ?? ""}
              onChange={(e) => {
                onChange({ mapLng: toCoord(e.target.value) });
              }}
            />
          )}
        </Field>
        <Field label="Map zoom">
          {(p) => (
            <Select
              {...p}
              options={ZOOMS}
              value={String(value.mapZoom)}
              onValueChange={(z) => {
                onChange({ mapZoom: Number(z) });
              }}
            />
          )}
        </Field>
      </div>

      <Field
        label="Google Maps listing link (optional)"
        hint="In Google Maps open the hotel → Share → Copy link. Guests tapping “Open in Google Maps” then see your listing and reviews."
        error={placeError}
      >
        {(p) => (
          <Input
            {...p}
            value={value.mapPlaceUrl}
            placeholder="https://maps.app.goo.gl/…"
            onChange={(e) => {
              onChange({ mapPlaceUrl: e.target.value.trim() });
            }}
          />
        )}
      </Field>

      <div className="flex flex-col gap-3">
        <p role="note" className={target.source === "pin" ? "text-terrace text-sm" : "text-cloud-slate text-sm"}>
          {SOURCE_TEXT[target.source]}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            aria-expanded={preview}
            onClick={() => {
              setPreview((v) => !v);
            }}
          >
            {preview ? "Hide map preview" : "Preview the website map"}
          </Button>
          <a
            href={links.open}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            Check in Google Maps <ExternalLink aria-hidden className="size-4" strokeWidth={1.5} />
          </a>
          {target.source === "pin" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange({ mapLat: null, mapLng: null });
                setNote({ ok: false, text: "Pin removed. Save to let the map use the address instead." });
              }}
            >
              Remove pin
            </Button>
          )}
        </div>
        {preview && (
          <div className="rounded-card border-hairline relative aspect-[16/9] overflow-hidden border">
            <iframe
              title="Map preview"
              src={links.embed}
              className="absolute inset-0 size-full border-0"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        )}
      </div>
    </div>
  );
}

const PLACEHOLDER: Record<SocialKey, string> = {
  instagram: "https://www.instagram.com/yolmohotel",
  facebook: "https://www.facebook.com/yolmohotel",
  tiktok: "https://www.tiktok.com/@yolmohotel",
  youtube: "https://www.youtube.com/@yolmohotel",
  tripadvisor: "https://www.tripadvisor.com/Hotel_Review-…",
  googleReviews: "https://g.page/r/…/review",
};

/** Social profiles → contact page, footer and search engines (schema.org sameAs). Leave a box empty to hide it. */
export function SocialForm({ value, onSave, busy }: { value: Social; onSave: (v: Social) => void; busy: boolean }) {
  const [v, setV] = useState(value);
  const accepted = new Set(socialLinks(v).map((l) => l.key));
  const errorFor = (key: SocialKey, label: string) =>
    v[key] && !accepted.has(key) ? `Paste the full https:// link from ${label}` : undefined;
  const invalid = SOCIAL.some(({ key, label }) => errorFor(key, label));

  return (
    <Card title="Social media (shown on the contact page and footer)">
      <p className="text-cloud-slate text-sm">Leave a box empty to hide that link. Links open in a new tab.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {SOCIAL.map(({ key, label }) => (
          <Field key={key} label={label} error={errorFor(key, label)}>
            {(p) => (
              <Input
                {...p}
                type="url"
                inputMode="url"
                value={v[key]}
                placeholder={PLACEHOLDER[key]}
                onChange={(e) => {
                  setV({ ...v, [key]: e.target.value.trim() });
                }}
              />
            )}
          </Field>
        ))}
      </div>
      <Button
        size="sm"
        variant="solid"
        className="w-fit"
        loading={busy}
        disabled={busy || invalid}
        onClick={() => {
          onSave(v);
        }}
      >
        Save social links
      </Button>
    </Card>
  );
}
