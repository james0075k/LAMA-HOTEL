import { Router } from "express";
import type { AppContext } from "../../lib/context";
import { adminRoute, idParams, publicRoute, slugParams } from "../../lib/http";
import { cookieNames } from "../../middleware/auth";
import { setImagesBody } from "../media/shared";
import {
  experienceAdminListSchema,
  experienceAdminSchema,
  experienceBody,
  experienceListQuery,
  experienceListSchema,
  experienceLocaleQuery,
  experiencePublicSchema,
  experienceUpdateBody,
} from "./schema";
import { experiencesService } from "./service";

export function experiencesRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = experiencesService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const P = "Experiences";
  const A = "Admin · Experiences";

  publicRoute(
    router,
    {
      method: "get",
      path: "/experiences",
      tag: P,
      summary: "Things to do: tea tasting, walks, cheese tasting…",
      query: experienceListQuery,
      response: experienceListSchema,
    },
    ({ query }) => s.publicList(query.locale, query.category),
  );
  publicRoute(
    router,
    {
      method: "get",
      path: "/experiences/:slug",
      tag: P,
      summary: "One experience.",
      params: slugParams,
      query: experienceLocaleQuery,
      response: experiencePublicSchema,
    },
    ({ params, query }) => s.publicOne(params.slug, query.locale),
  );

  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "get",
      path: "/admin/experiences",
      tag: A,
      summary: "All experiences.",
      response: experienceAdminListSchema,
    },
    () => s.adminList(),
  );
  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "get",
      path: "/admin/experiences/:id",
      tag: A,
      summary: "One experience.",
      params: idParams,
      response: experienceAdminSchema,
    },
    ({ params }) => s.adminOne(params.id),
  );
  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "post",
      path: "/admin/experiences",
      tag: A,
      summary: "Create an experience.",
      body: experienceBody,
      response: experienceAdminSchema,
      status: 201,
    },
    ({ actor, body }) => s.create(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "patch",
      path: "/admin/experiences/:id",
      tag: A,
      summary: "Update an experience.",
      params: idParams,
      body: experienceUpdateBody,
      response: experienceAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "delete",
      path: "/admin/experiences/:id",
      tag: A,
      summary: "Delete an experience with no bookings.",
      params: idParams,
    },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  adminRoute(
    router,
    csrf,
    "experiences:manage",
    {
      method: "put",
      path: "/admin/experiences/:id/images",
      tag: A,
      summary: "Set photos in display order.",
      params: idParams,
      body: setImagesBody,
      response: experienceAdminSchema,
    },
    ({ actor, params, body }) => s.setImages(actor, params.id, body.mediaIds),
  );
  return router;
}
