import { z } from "zod";

/*
 * PATCH bodies: every field optional and WITHOUT its default.
 * `schema.partial()` keeps `.default()`s, so a PATCH of `{ question }` would come back as
 * `{ question, published: true, sortOrder: 0 }` and silently reset fields the client never sent.
 */

type NoDefault<S> = S extends z.ZodDefault<infer Inner> ? Inner : S;
type PatchShape<T extends z.ZodRawShape> = { [K in keyof T]: z.ZodOptional<NoDefault<T[K]>> };

export function patchOf<T extends z.ZodRawShape>(schema: z.ZodObject<T>): z.ZodObject<PatchShape<T>> {
  const shape = Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => {
      const inner = field instanceof z.ZodDefault ? (field.unwrap() as z.ZodType) : (field as z.ZodType);
      return [key, inner.optional()];
    }),
  );
  return z.object(shape) as unknown as z.ZodObject<PatchShape<T>>;
}
