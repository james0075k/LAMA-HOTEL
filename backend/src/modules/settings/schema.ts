import { z } from "zod";
import { localizedSchema } from "../../lib/i18n";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, e.g. 14:00");
const phone = z.string().regex(/^\+?[0-9 ()-]{7,20}$/, "Use digits, spaces and an optional leading +");

/** Host matches exactly or as a subdomain ("www.facebook.com" ok, "notfacebook.com" / "facebook.com.evil.io" not). */
const onHost = (hostname: string, host: string | RegExp) =>
  typeof host === "string" ? hostname === host || hostname.endsWith(`.${host}`) : host.test(hostname);

/**
 * An https link on one of the given sites, or "" (not set). Links are shown to guests, so only the platform's own
 * domain is accepted — never javascript:, plain http or look-alike hosts.
 */
const linkOn = (site: string, hosts: (string | RegExp)[]) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((v) => {
      if (v === "") return true;
      try {
        const u = new URL(v);
        return u.protocol === "https:" && hosts.some((h) => onHost(u.hostname, h));
      } catch {
        return false;
      }
    }, `Paste the full https:// link from ${site}`);

const googleHosts = [/(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/, "goo.gl", "g.page"];

/**
 * Every setting the hotel can change, with its own schema. Facts the owner hasn't confirmed stay as
 * [[TODO]] placeholders (docs/OPEN_QUESTIONS.md) — never invented.
 */
export const settingSchemas = {
  hotel: z.object({
    name: z.string().min(2).max(120),
    phone: phone.or(z.literal("")),
    whatsapp: phone.or(z.literal("")),
    email: z.email().or(z.literal("")),
    address: localizedSchema,
    mapLat: z.number().min(-90).max(90).nullable(),
    mapLng: z.number().min(-180).max(180).nullable(),
    checkInTime: time,
    checkOutTime: time,
    // Added 2026-12-04. Defaults keep hotel details saved before then valid (no silent fallback to placeholders).
    /** Second number: landline or reception mobile. */
    phone2: phone.or(z.literal("")).default(""),
    /** Google Maps zoom for the embedded map: 13 town · 15 streets · 17 building. */
    mapZoom: z.number().int().min(3).max(20).default(15),
    /** The hotel's Google Maps place link ("Share" → copy link): "Open in Google Maps" shows the listing + reviews. */
    mapPlaceUrl: linkOn("Google Maps", googleHosts).default(""),
  }),
  /** Social profiles shown on the contact page and footer, and as schema.org sameAs. "" = not shown. */
  social: z.object({
    facebook: linkOn("Facebook", ["facebook.com", "fb.com"]).default(""),
    instagram: linkOn("Instagram", ["instagram.com"]).default(""),
    tiktok: linkOn("TikTok", ["tiktok.com"]).default(""),
    youtube: linkOn("YouTube", ["youtube.com", "youtu.be"]).default(""),
    tripadvisor: linkOn("Tripadvisor", [/(^|\.)tripadvisor\.[a-z]{2,3}(\.[a-z]{2})?$/]).default(""),
    googleReviews: linkOn("Google", googleHosts).default(""),
  }),
  tax: z.object({
    /** Nepal VAT. */
    vatPercent: z.number().min(0).max(30),
    serviceChargePercent: z.number().min(0).max(20),
  }),
  booking: z.object({
    holdMinutes: z.number().int().min(5).max(60),
    maxRoomsPerBooking: z.number().int().min(1).max(20),
    childMaxAge: z.number().int().min(1).max(17),
  }),
  dining: z.object({
    breakfast: z.object({ from: time, to: time }),
    lunch: z.object({ from: time, to: time }),
    dinner: z.object({ from: time, to: time }),
    /** 0 = Sunday … 6 = Saturday */
    bbqNights: z.array(z.number().int().min(0).max(6)).max(7),
  }),
} as const;

export type SettingKey = keyof typeof settingSchemas;
export const SETTING_KEYS = Object.keys(settingSchemas) as SettingKey[];
export type Settings = { [K in SettingKey]: z.infer<(typeof settingSchemas)[K]> };

/** Safe defaults — used until the owner saves real values. */
export const defaultSettings: Settings = {
  hotel: {
    name: "Yolmo Hotel",
    phone: "",
    whatsapp: "",
    email: "",
    address: { en: "[[TODO: address]], Ilam, Koshi Province, Nepal" },
    mapLat: null,
    mapLng: null,
    checkInTime: "14:00",
    checkOutTime: "11:00",
    phone2: "",
    mapZoom: 15,
    mapPlaceUrl: "",
  },
  social: { facebook: "", instagram: "", tiktok: "", youtube: "", tripadvisor: "", googleReviews: "" },
  tax: { vatPercent: 13, serviceChargePercent: 10 },
  booking: { holdMinutes: 15, maxRoomsPerBooking: 4, childMaxAge: 12 },
  dining: {
    breakfast: { from: "07:00", to: "10:00" },
    lunch: { from: "12:00", to: "15:00" },
    dinner: { from: "18:30", to: "21:30" },
    bbqNights: [5, 6],
  },
};

export const settingsSchema = z.object(settingSchemas).meta({ id: "Settings" });
export const publicSettingsSchema = z
  .object({
    hotel: settingSchemas.hotel,
    social: settingSchemas.social,
    tax: settingSchemas.tax,
    dining: settingSchemas.dining,
  })
  .meta({ id: "PublicSettings" });

export const settingKeyParams = z.object({ key: z.enum(SETTING_KEYS as [SettingKey, ...SettingKey[]]) });
