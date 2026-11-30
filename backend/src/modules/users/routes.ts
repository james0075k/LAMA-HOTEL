import { Router } from "express";
import type { AppContext } from "../../lib/context";
import { adminRoute, idParams } from "../../lib/http";
import { cookieNames } from "../../middleware/auth";
import { createStaffBody, staffListSchema, staffSchema, updateStaffBody } from "./schema";
import { usersService } from "./service";

const TAG = "Admin · Staff";

export function usersRoutes(ctx: AppContext): Router {
  const router = Router();
  const service = usersService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;

  adminRoute(
    router,
    csrf,
    "users:manage",
    { method: "get", path: "/admin/users", tag: TAG, summary: "List staff accounts.", response: staffListSchema },
    async () => ({ data: await service.list() }),
  );

  adminRoute(
    router,
    csrf,
    "users:manage",
    {
      method: "post",
      path: "/admin/users",
      tag: TAG,
      summary: "Create a staff account with a temporary password.",
      body: createStaffBody,
      response: staffSchema,
      status: 201,
    },
    ({ actor, body }) => service.create(actor, body),
  );

  adminRoute(
    router,
    csrf,
    "users:manage",
    {
      method: "patch",
      path: "/admin/users/:id",
      tag: TAG,
      summary: "Rename, change role, or switch an account off (signs them out everywhere).",
      params: idParams,
      body: updateStaffBody,
      response: staffSchema,
    },
    ({ actor, params, body }) => service.update(actor, params.id, body),
  );

  return router;
}
