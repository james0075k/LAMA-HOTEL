import { Router } from "express";
import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import { audit } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { addDaysIso, dateOnly, isoDateSchema, isoOf } from "../../lib/dates";
import { AppError, conflict, ErrorCode, isUniqueViolation, notFound } from "../../lib/errors";
import { adminRoute, idParams } from "../../lib/http";
import { localizedSchema, readLocalized } from "../../lib/i18n";
import { invalidate } from "../../lib/module";
import { cookieNames } from "../../middleware/auth";

/* Rate plans + per-date prices / closed dates (admin "Rates" calendar). Rooms' public "from" price stays the base rate. */

const planSchema = z
  .object({
    id: z.string(),
    roomTypeId: z.string(),
    code: z.string(),
    name: localizedSchema,
    refundable: z.boolean(),
    breakfastIncluded: z.boolean(),
    cancellationDays: z.number().int(),
    minNights: z.number().int(),
    isActive: z.boolean(),
  })
  .meta({ id: "AdminRatePlan" });

const planBody = z
  .object({
    roomTypeId: z.string().min(1),
    code: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{2,40}$/, "Lowercase letters, numbers and hyphens, e.g. flex-bb"),
    name: localizedSchema,
    refundable: z.boolean(),
    breakfastIncluded: z.boolean(),
    cancellationDays: z.number().int().min(0).max(60),
    minNights: z.number().int().min(1).max(30).default(1),
    isActive: z.boolean().default(true),
  })
  .meta({ id: "AdminRatePlanInput" });
const planUpdateBody = patchOf(planBody.omit({ roomTypeId: true, code: true })).meta({ id: "AdminRatePlanUpdate" });

const gridQuery = z.object({
  roomTypeId: z.string().min(1),
  from: isoDateSchema,
  days: z.coerce.number().int().min(1).max(92).default(31),
});

const gridSchema = z
  .object({
    roomType: z.object({ id: z.string(), name: z.string(), baseRatePaisa: z.number().int() }),
    dates: z.array(z.string()),
    plans: z.array(planSchema),
    overrides: z.array(
      z.object({
        ratePlanId: z.string(),
        date: z.string(),
        pricePaisa: z.number().int().nullable(),
        closed: z.boolean(),
      }),
    ),
  })
  .meta({ id: "AdminRateGrid" });

const bulkBody = z
  .object({
    ratePlanIds: z.array(z.string().min(1)).min(1).max(20),
    dates: z.array(isoDateSchema).min(1).max(366),
    /** Price for these nights; null = back to the room type's base rate. Omit to leave prices alone. */
    pricePaisa: z.number().int().min(0).max(100_000_000).nullable().optional(),
    /** Close (no online bookings) or reopen. Omit to leave as is. */
    closed: z.boolean().optional(),
  })
  .refine((b) => b.pricePaisa !== undefined || b.closed !== undefined, "Choose a price or open/close.")
  .meta({ id: "AdminRateBulkUpdate" });

const toPlan = (p: {
  id: string;
  roomTypeId: string;
  code: string;
  name: unknown;
  refundable: boolean;
  breakfastIncluded: boolean;
  cancellationDays: number;
  minNights: number;
  isActive: boolean;
}) => ({
  ...p,
  name: readLocalized(p.name),
});

export function ratesRoutes(ctx: AppContext): Router {
  const router = Router();
  const { prisma } = ctx;
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const T = "Admin · Rates";

  async function grid(q: z.output<typeof gridQuery>) {
    const type = await prisma.roomType.findUnique({ where: { id: q.roomTypeId } });
    if (!type) throw notFound("Room type");
    const dates = Array.from({ length: q.days }, (_, i) => addDaysIso(q.from, i));
    const plans = await prisma.ratePlan.findMany({
      where: { roomTypeId: type.id },
      orderBy: { code: "asc" },
      include: {
        overrides: { where: { date: { gte: dateOnly(q.from), lte: dateOnly(dates[dates.length - 1] ?? q.from) } } },
      },
    });
    return {
      roomType: { id: type.id, name: readLocalized(type.name).en, baseRatePaisa: type.baseRatePaisa },
      dates,
      plans: plans.map(({ overrides: _o, ...p }) => toPlan(p)),
      overrides: plans.flatMap((p) =>
        p.overrides.map((o) => ({ ratePlanId: p.id, date: isoOf(o.date), pricePaisa: o.pricePaisa, closed: o.closed })),
      ),
    };
  }

  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "get",
      path: "/admin/rates",
      tag: T,
      summary: "Prices and closed dates per rate plan for a room type.",
      query: gridQuery,
      response: gridSchema,
    },
    ({ query }) => grid(query),
  );

  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "put",
      path: "/admin/rates",
      tag: T,
      summary: "Bulk: set a price, back to base, close or reopen many nights for one or more rate plans.",
      body: bulkBody,
      response: z.object({ updated: z.number().int() }).meta({ id: "AdminRateBulkResult" }),
    },
    async ({ actor, body }) => {
      const plans = await prisma.ratePlan.findMany({ where: { id: { in: body.ratePlanIds } }, select: { id: true } });
      if (plans.length !== body.ratePlanIds.length) throw notFound("Rate plan");
      const dates = [...new Set(body.dates)];
      let updated = 0;
      await prisma.$transaction(async (tx) => {
        for (const ratePlanId of body.ratePlanIds) {
          for (const d of dates) {
            const key = { ratePlanId_date: { ratePlanId, date: dateOnly(d) } };
            const existing = await tx.rateOverride.findUnique({ where: key });
            const pricePaisa = body.pricePaisa !== undefined ? body.pricePaisa : (existing?.pricePaisa ?? null);
            const closed = body.closed ?? existing?.closed ?? false;
            if (pricePaisa === null && !closed) {
              if (existing) await tx.rateOverride.delete({ where: key });
            } else {
              await tx.rateOverride.upsert({
                where: key,
                create: { ratePlanId, date: dateOnly(d), pricePaisa, closed },
                update: { pricePaisa, closed },
              });
            }
            updated++;
          }
        }
        await audit(tx, actor, {
          action: "rates bulk update",
          entity: "RatePlan",
          entityId: body.ratePlanIds.join(","),
          after: {
            dates: `${dates[0] ?? ""}…${dates[dates.length - 1] ?? ""} (${String(dates.length)})`,
            pricePaisa: body.pricePaisa,
            closed: body.closed,
          },
        });
      });
      return { updated };
    },
  );

  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "post",
      path: "/admin/rate-plans",
      tag: T,
      summary: "New rate plan for a room type.",
      body: planBody,
      response: planSchema,
      status: 201,
    },
    async ({ actor, body }) => {
      if (!(await prisma.roomType.findUnique({ where: { id: body.roomTypeId }, select: { id: true } }))) {
        throw new AppError(ErrorCode.VALIDATION_FAILED, 400, "Choose a room type.", [
          { path: "roomTypeId", message: "Choose a room type." },
        ]);
      }
      try {
        const p = await prisma.$transaction(async (tx) => {
          const row = await tx.ratePlan.create({ data: body });
          await audit(tx, actor, { action: "create", entity: "RatePlan", entityId: row.id, after: row });
          return row;
        });
        await invalidate(ctx, ["rooms"]);
        return toPlan(p);
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("This room type already has a rate with that code.");
        throw err;
      }
    },
  );

  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "patch",
      path: "/admin/rate-plans/:id",
      tag: T,
      summary: "Edit a rate plan (name, policy, minimum stay, on/off).",
      params: idParams,
      body: planUpdateBody,
      response: planSchema,
    },
    async ({ actor, params, body }) => {
      const before = await prisma.ratePlan.findUnique({ where: { id: params.id } });
      if (!before) throw notFound("Rate plan");
      const p = await prisma.$transaction(async (tx) => {
        const after = await tx.ratePlan.update({ where: { id: params.id }, data: body });
        await audit(tx, actor, { action: "update", entity: "RatePlan", entityId: params.id, before, after });
        return after;
      });
      await invalidate(ctx, ["rooms"]);
      return toPlan(p);
    },
  );

  return router;
}
