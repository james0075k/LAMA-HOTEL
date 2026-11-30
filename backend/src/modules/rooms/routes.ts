import { Router } from "express";
import type { AppContext } from "../../lib/context";
import { adminRoute, idParams, publicRoute, slugParams } from "../../lib/http";
import { cookieNames } from "../../middleware/auth";
import { setImagesBody } from "../media/shared";
import {
  localeQuery,
  roomBody,
  roomSchema,
  roomTypeAdminListSchema,
  roomTypeAdminSchema,
  roomTypeBody,
  roomTypeListSchema,
  roomTypePublicSchema,
  roomTypeUpdateBody,
  roomUpdateBody,
} from "./schema";
import { roomsService } from "./service";

export function roomsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = roomsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Rooms";

  publicRoute(
    router,
    {
      method: "get",
      path: "/rooms",
      tag: "Rooms",
      summary: "Room types shown on the website.",
      query: localeQuery,
      response: roomTypeListSchema,
    },
    ({ query }) => s.publicList(query.locale),
  );
  publicRoute(
    router,
    {
      method: "get",
      path: "/rooms/:slug",
      tag: "Rooms",
      summary: "One room type.",
      params: slugParams,
      query: localeQuery,
      response: roomTypePublicSchema,
    },
    ({ params, query }) => s.publicOne(params.slug, query.locale),
  );

  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "get",
      path: "/admin/room-types",
      tag: A,
      summary: "All room types with rooms and photos.",
      response: roomTypeAdminListSchema,
    },
    () => s.adminList(),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "get",
      path: "/admin/room-types/:id",
      tag: A,
      summary: "One room type.",
      params: idParams,
      response: roomTypeAdminSchema,
    },
    ({ params }) => s.adminOne(params.id),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "post",
      path: "/admin/room-types",
      tag: A,
      summary: "Create a room type.",
      body: roomTypeBody,
      response: roomTypeAdminSchema,
      status: 201,
    },
    ({ actor, body }) => s.create(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "patch",
      path: "/admin/room-types/:id",
      tag: A,
      summary: "Update a room type.",
      params: idParams,
      body: roomTypeUpdateBody,
      response: roomTypeAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "delete",
      path: "/admin/room-types/:id",
      tag: A,
      summary: "Delete an empty room type.",
      params: idParams,
    },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "put",
      path: "/admin/room-types/:id/images",
      tag: A,
      summary: "Set photos in display order.",
      params: idParams,
      body: setImagesBody,
      response: roomTypeAdminSchema,
    },
    ({ actor, params, body }) => s.setImages(actor, params.id, body.mediaIds),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "post",
      path: "/admin/rooms",
      tag: A,
      summary: "Add a physical room.",
      body: roomBody,
      response: roomSchema,
      status: 201,
    },
    ({ actor, body }) => s.createRoom(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "rooms:manage",
    {
      method: "patch",
      path: "/admin/rooms/:id",
      tag: A,
      summary: "Update a room (number, type, status).",
      params: idParams,
      body: roomUpdateBody,
      response: roomSchema,
    },
    ({ actor, params, body }) => s.updateRoom(actor, params.id, body),
  );

  return router;
}
