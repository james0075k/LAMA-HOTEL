import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://u:p@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379",
  FRONTEND_URL: "http://localhost:3000",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  TOTP_ENC_KEY: Buffer.alloc(32, 1).toString("base64"),
};

describe("parseEnv", () => {
  it("applies defaults", () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it("splits comma lists and drops blanks", () => {
    const env = parseEnv({ ...valid, CORS_ORIGINS: "http://a.com, ,http://b.com" });
    expect(env.CORS_ORIGINS).toEqual(["http://a.com", "http://b.com"]);
  });

  it("treats empty optional strings as unset", () => {
    expect(parseEnv({ ...valid, SENTRY_DSN: "" }).SENTRY_DSN).toBeUndefined();
  });

  it("rejects short JWT secrets", () => {
    expect(() => parseEnv({ ...valid, JWT_ACCESS_SECRET: "short" })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() => parseEnv({ ...valid, DATABASE_URL: "mongodb://x" })).toThrow(/DATABASE_URL/);
  });

  it("needs a 32-byte TOTP encryption key", () => {
    expect(() => parseEnv({ ...valid, TOTP_ENC_KEY: Buffer.alloc(16).toString("base64") })).toThrow(/TOTP_ENC_KEY/);
  });

  it("requires Redis and SMTP in production only", () => {
    const { REDIS_URL: _redis, ...local } = valid;
    const message = (() => {
      try {
        parseEnv({ ...local, NODE_ENV: "production" });
        return "";
      } catch (e) {
        return (e as Error).message;
      }
    })();
    expect(message).toContain("REDIS_URL");
    expect(message).toContain("SMTP_URL");
    expect(
      parseEnv({ ...local, NODE_ENV: "production", REDIS_URL: "redis://r:6379", SMTP_URL: "smtp://s:25" }).NODE_ENV,
    ).toBe("production");
    expect(parseEnv(local).REDIS_URL).toBeUndefined();
  });
});
