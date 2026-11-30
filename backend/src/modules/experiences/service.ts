import type { z } from "zod";
import type { ExperienceCategory } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { pick, readLocalized, type Locale } from "../../lib/i18n";
import { invalidate, PUBLIC_TTL } from "../../lib/module";
import { assertMediaExist, toAdminImages, toPublicImages } from "../media/shared";
import { experiencesRepo } from "./repo";
import type { experienceBody, experienceUpdateBody } from "./schema";

type Row = NonNullable<Awaited<ReturnType<typeof experiencesRepo.adminById>>>;
const TAGS = ["experiences"];

const toPublic = (r: Row, locale: Locale) => ({
  slug: r.slug,
  name: pick(r.name, locale),
  summary: pick(r.summary, locale),
  body: pick(r.body, locale),
  durationMin: r.durationMin,
  pricePaisa: r.pricePaisa,
  maxGuests: r.maxGuests,
  category: r.category,
  isHotelRun: r.isHotelRun,
  images: toPublicImages(r.images, locale),
});

const toAdmin = (r: Row) => ({
  id: r.id,
  slug: r.slug,
  name: readLocalized(r.name),
  summary: readLocalized(r.summary),
  body: readLocalized(r.body),
  durationMin: r.durationMin,
  pricePaisa: r.pricePaisa,
  maxGuests: r.maxGuests,
  category: r.category,
  isHotelRun: r.isHotelRun,
  isActive: r.isActive,
  sortOrder: r.sortOrder,
  images: toAdminImages(r.images),
  updatedAt: r.updatedAt,
});

const slugTaken = () => conflict("Another experience already uses that web address (slug).");

export function experiencesService(ctx: AppContext) {
  const { prisma } = ctx;
  async function adminOne(id: string) {
    const row = await experiencesRepo.adminById(prisma, id);
    if (!row) throw notFound("Experience");
    return toAdmin(row);
  }
  async function mutate<T>(fn: () => Promise<T>): Promise<T> {
    try {
      const out = await fn();
      await invalidate(ctx, TAGS);
      return out;
    } catch (err) {
      if (isUniqueViolation(err)) throw slugTaken();
      throw err;
    }
  }

  return {
    publicList: (locale: Locale, category?: ExperienceCategory) =>
      ctx.cache.wrap(`experiences:list:${category ?? "all"}:${locale}`, PUBLIC_TTL, TAGS, async () => ({
        data: (await experiencesRepo.publicList(prisma, category)).map((r) => toPublic(r, locale)),
      })),
    publicOne: (slug: string, locale: Locale) =>
      ctx.cache.wrap(`experiences:${slug}:${locale}`, PUBLIC_TTL, TAGS, async () => {
        const row = await experiencesRepo.publicBySlug(prisma, slug);
        if (!row) throw notFound("Experience");
        return toPublic(row, locale);
      }),
    adminList: async () => ({ data: (await experiencesRepo.adminList(prisma)).map(toAdmin) }),
    adminOne,

    create: (actor: Actor, input: z.output<typeof experienceBody>) =>
      mutate(async () => {
        const row = await prisma.$transaction(async (tx) => {
          const r = await experiencesRepo.create(tx, input);
          await audit(tx, actor, { action: "create", entity: "Experience", entityId: r.id, after: r });
          return r;
        });
        return adminOne(row.id);
      }),

    async update(actor: Actor, id: string, input: z.output<typeof experienceUpdateBody>) {
      const before = await adminOne(id);
      return mutate(async () => {
        await prisma.$transaction(async (tx) => {
          const after = await experiencesRepo.update(tx, id, input);
          await audit(tx, actor, { action: "update", entity: "Experience", entityId: id, before, after });
        });
        return adminOne(id);
      });
    },

    async remove(actor: Actor, id: string) {
      const before = await adminOne(id);
      if (await experiencesRepo.hasBookedSlots(prisma, id)) {
        throw conflict("Guests have booked this experience. Hide it instead of deleting it.");
      }
      await mutate(() =>
        prisma.$transaction(async (tx) => {
          await experiencesRepo.remove(tx, id);
          await audit(tx, actor, { action: "delete", entity: "Experience", entityId: id, before });
        }),
      );
    },

    async setImages(actor: Actor, id: string, mediaIds: string[]) {
      const before = await adminOne(id);
      await assertMediaExist(prisma, mediaIds);
      return mutate(async () => {
        await prisma.$transaction(async (tx) => {
          await experiencesRepo.setImages(tx, id, mediaIds);
          await audit(tx, actor, {
            action: "images",
            entity: "Experience",
            entityId: id,
            before: before.images.map((i) => i.mediaId),
            after: mediaIds,
          });
        });
        return adminOne(id);
      });
    },
  };
}
