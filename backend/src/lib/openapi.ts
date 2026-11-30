import { OpenAPIRegistry, OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";

/** Single registry: every route() call registers its path here, so docs cannot drift from the code. */
export const registry = new OpenAPIRegistry();

registry.registerComponent("securitySchemes", "cookieAuth", {
  type: "apiKey",
  in: "cookie",
  name: "<prefix>_at",
  description: "Access-token cookie set by POST /v1/auth/login. Mutations also need the X-CSRF-Token header.",
});

/** Versioned by API generation (v1), not by git SHA, so the committed spec only changes when the API does. */
export function openApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Yolmo Hotel API",
      version: "1.0.0",
      description:
        "Money is integer paisa. Dates are ISO 8601; stay nights are YYYY-MM-DD in Asia/Kathmandu. Errors follow the Error schema.",
    },
    servers: [{ url: "/" }],
  });
}

/** Express "/rooms/:slug" → OpenAPI "/rooms/{slug}". */
export function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
}
