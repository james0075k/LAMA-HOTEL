import type { Prisma } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { AppError, ErrorCode } from "../../lib/errors";
import { invalidate } from "../../lib/module";
import { defaultSettings, SETTING_KEYS, settingSchemas, type SettingKey, type Settings } from "./schema";

const settingsRepo = {
  all: (db: Db) => db.setting.findMany(),
  upsert: (db: Db, key: string, value: Prisma.InputJsonValue) =>
    db.setting.upsert({ where: { key }, create: { key, value }, update: { value } }),
};

/** Stored values merged over defaults; a corrupt stored value falls back to the default (and is logged by caller). */
export async function readSettings(db: Db): Promise<Settings> {
  const rows = await settingsRepo.all(db);
  const out = structuredClone(defaultSettings) as Record<SettingKey, unknown>;
  for (const row of rows) {
    if (!(SETTING_KEYS as string[]).includes(row.key)) continue;
    const key = row.key as SettingKey;
    const parsed = settingSchemas[key].safeParse(row.value);
    if (parsed.success) out[key] = parsed.data;
  }
  return out as Settings;
}

export function settingsService(ctx: AppContext) {
  return {
    all: () => readSettings(ctx.prisma),
    publicView: () =>
      ctx.cache.wrap("settings:public", 300, ["settings"], async () => {
        const s = await readSettings(ctx.prisma);
        return { hotel: s.hotel, social: s.social, tax: s.tax, dining: s.dining };
      }),
    async put(actor: Actor, key: SettingKey, value: unknown) {
      const parsed = settingSchemas[key].safeParse(value);
      if (!parsed.success) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          400,
          "Some settings are not valid.",
          parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
        );
      }
      const before = (await readSettings(ctx.prisma))[key];
      await ctx.prisma.$transaction(async (tx) => {
        await settingsRepo.upsert(tx, key, parsed.data);
        await audit(tx, actor, { action: "update", entity: "Setting", entityId: key, before, after: parsed.data });
      });
      await invalidate(ctx, ["settings"]);
      return readSettings(ctx.prisma);
    },
  };
}
