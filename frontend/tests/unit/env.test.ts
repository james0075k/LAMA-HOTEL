import { describe, expect, it } from "vitest";
import { isNonPublicEnv, parsePublicEnv, parseServerEnv } from "@/lib/env";

describe("parsePublicEnv", () => {
  it("defaults to local", () => {
    expect(parsePublicEnv({}).NEXT_PUBLIC_ENV).toBe("local");
  });

  it("rejects an unknown environment name", () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_ENV: "prod" })).toThrow(/NEXT_PUBLIC_ENV/);
  });

  it("keeps Nepali pages noindex unless explicitly enabled", () => {
    expect(parsePublicEnv({}).NEXT_PUBLIC_NE_INDEXABLE).toBe("false");
    expect(parsePublicEnv({ NEXT_PUBLIC_NE_INDEXABLE: "true" }).NEXT_PUBLIC_NE_INDEXABLE).toBe("true");
    expect(() => parsePublicEnv({ NEXT_PUBLIC_NE_INDEXABLE: "yes" })).toThrow(/NEXT_PUBLIC_NE_INDEXABLE/);
  });
});

describe("parseServerEnv", () => {
  it("treats empty strings as unset", () => {
    const env = parseServerEnv({ API_PROXY_TARGET: "", PREVIEW_BASIC_AUTH: "", REDIS_URL: "" });
    expect(env.API_PROXY_TARGET).toBeUndefined();
    expect(env.PREVIEW_BASIC_AUTH).toBeUndefined();
    expect(env.REDIS_URL).toBeUndefined();
  });

  it("validates basic auth format and redis URL", () => {
    expect(() => parseServerEnv({ PREVIEW_BASIC_AUTH: "nocolon" })).toThrow(/PREVIEW_BASIC_AUTH/);
    expect(() => parseServerEnv({ REDIS_URL: "http://x" })).toThrow(/REDIS_URL/);
  });
});

describe("isNonPublicEnv", () => {
  it("is true only for preview and staging", () => {
    expect(isNonPublicEnv("preview")).toBe(true);
    expect(isNonPublicEnv("staging")).toBe(true);
    expect(isNonPublicEnv("production")).toBe(false);
    expect(isNonPublicEnv("local")).toBe(false);
  });
});
