import { describe, expect, it } from "vitest";
import { z } from "zod";
import { patchOf } from "./patch-schema";

describe("patchOf", () => {
  const base = z.object({ name: z.string(), published: z.boolean().default(true), sortOrder: z.number().default(0) });

  it("doesn't fill in defaults for fields the client didn't send", () => {
    expect(patchOf(base).parse({ name: "x" })).toEqual({ name: "x" });
    expect(patchOf(base).parse({})).toEqual({});
  });

  it("still validates the fields that are sent", () => {
    expect(patchOf(base).parse({ published: false })).toEqual({ published: false });
    expect(() => patchOf(base).parse({ sortOrder: "first" })).toThrow();
  });
});
