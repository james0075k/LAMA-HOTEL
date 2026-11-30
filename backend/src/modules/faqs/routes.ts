import { Router } from "express";
import type { AppContext } from "../../lib/context";
import { adminRoute, idParams, publicRoute } from "../../lib/http";
import { cookieNames } from "../../middleware/auth";
import { faqAdminListSchema, faqAdminSchema, faqBody, faqListSchema, faqQuery, faqUpdateBody } from "./schema";
import { faqsService } from "./service";

export function faqsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = faqsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · FAQ";

  publicRoute(
    router,
    {
      method: "get",
      path: "/faqs",
      tag: "FAQ",
      summary: "Published questions and answers.",
      query: faqQuery,
      response: faqListSchema,
    },
    ({ query }) => s.publicList(query.locale, query.category),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    { method: "get", path: "/admin/faqs", tag: A, summary: "All questions.", response: faqAdminListSchema },
    () => s.adminList(),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "post",
      path: "/admin/faqs",
      tag: A,
      summary: "Add a question.",
      body: faqBody,
      response: faqAdminSchema,
      status: 201,
    },
    ({ actor, body }) => s.create(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "patch",
      path: "/admin/faqs/:id",
      tag: A,
      summary: "Edit a question.",
      params: idParams,
      body: faqUpdateBody,
      response: faqAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    { method: "delete", path: "/admin/faqs/:id", tag: A, summary: "Delete a question.", params: idParams },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  return router;
}
