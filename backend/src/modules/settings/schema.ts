import { z } from "zod";
import { localizedSchema } from "../../lib/i18n";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, e.g. 14:00");
const phone = z.string().regex(/^\+?[0-9 ()-]{7,20}$/, "Use digits, spaces and an optional leading +");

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
  },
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
  .object({ hotel: settingSchemas.hotel, tax: settingSchemas.tax, dining: settingSchemas.dining })
  .meta({ id: "PublicSettings" });

export const settingKeyParams = z.object({ key: z.enum(SETTING_KEYS as [SettingKey, ...SettingKey[]]) });
