import { Router } from "express";
import { z } from "zod";
import type { AppContext, Db } from "../../lib/context";
import { adminRoute } from "../../lib/http";
import { pageArgs, pageOf, pageQuerySchema, toPage } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";

// Small read-only module: schema + repo + route together.

const auditEntrySchema = z
  .object({
    id: z.string(),
    action: z.string(),
    entity: z.string(),
    entityId: z.string(),
    diff: z.unknown(),
    ip: z.string().nullable(),
    createdAt: z.date(),
    user: z.object({ id: z.string(), name: z.string(), email: z.string() }).nullable(),
  })
  .meta({ id: "AuditEntry" });

const auditQuery = pageQuerySchema.extend({
  entity: z.string().max(40).optional(),
  entityId: z.string().max(64).optional(),
  userId: z.string().max(64).optional(),
});

const auditRepo = {
  page: (db: Db, q: z.output<typeof auditQuery>) =>
    db.auditLog.findMany({
      where: {
        ...(q.entity ? { entity: q.entity } : {}),
        ...(q.entityId ? { entityId: q.entityId } : {}),
        ...(q.userId ? { userId: q.userId } : {}),
      },
      include: { user: { select: { id: true, name: true, email: true } } },
      ...pageArgs(q),
    }),
};

export function auditRoutes(ctx: AppContext): Router {
  const router = Router();
  adminRoute(
    router,
    cookieNames(ctx.env.COOKIE_PREFIX).csrf,
    "audit:read",
    {
      method: "get",
      path: "/admin/audit",
      tag: "Admin · Audit",
      summary: "Who changed what, newest first.",
      query: auditQuery,
      response: pageOf(auditEntrySchema, "AuditPage"),
    },
    async ({ query }) => toPage(await auditRepo.page(ctx.prisma, query), query.limit),
  );
  return router;
}
