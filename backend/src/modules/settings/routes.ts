import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../lib/context";
import { adminRoute, publicRoute } from "../../lib/http";
import { cookieNames } from "../../middleware/auth";
import { publicSettingsSchema, settingKeyParams, settingsSchema } from "./schema";
import { settingsService } from "./service";

export function settingsRoutes(ctx: AppContext): Router {
  const router = Router();
  const service = settingsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;

  publicRoute(
    router,
    {
      method: "get",
      path: "/settings/public",
      tag: "Settings",
      summary: "Contact details, map, social links, taxes and dining hours shown on the website.",
      response: publicSettingsSchema,
    },
    () => service.publicView(),
  );

  adminRoute(
    router,
    csrf,
    "settings:manage",
    {
      method: "get",
      path: "/admin/settings",
      tag: "Admin · Settings",
      summary: "All settings.",
      response: settingsSchema,
    },
    () => service.all(),
  );

  adminRoute(
    router,
    csrf,
    "settings:manage",
    {
      method: "put",
      path: "/admin/settings/:key",
      tag: "Admin · Settings",
      summary: "Replace one settings group (validated against that group's schema).",
      params: settingKeyParams,
      body: z.object({ value: z.unknown() }),
      response: settingsSchema,
    },
    ({ actor, params, body }) => service.put(actor, params.key, body.value),
  );

  return router;
}
