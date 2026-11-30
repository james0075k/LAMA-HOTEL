// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import middleware from "@/middleware";

const req = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, "https://preview.example.com"), { headers });

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("middleware", () => {
  it("asks for basic auth on the preview when a password is set", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "preview");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "client:tea-leaf");
    const res = middleware(req("/"));
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Basic");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
  });

  it("lets the right password through and still sends noindex", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "preview");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "client:tea-leaf");
    const res = middleware(req("/rooms", { authorization: `Basic ${btoa("client:tea-leaf")}` }));
    expect(res.status).not.toBe(401);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("treats an empty password as auth off (Hostinger staging: Nginx handles it)", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "staging");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "");
    const res = middleware(req("/"));
    expect(res.status).not.toBe(401);
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("does not send noindex on production public pages", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "production");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "");
    const res = middleware(req("/"));
    expect(res.headers.get("x-robots-tag")).toBeNull();
  });

  it("always sends noindex on /admin, even in production", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "production");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "");
    const res = middleware(req("/admin/login"));
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("redirects the redundant /en prefix to the clean URL", () => {
    vi.stubEnv("NEXT_PUBLIC_ENV", "production");
    vi.stubEnv("PREVIEW_BASIC_AUTH", "");
    const res = middleware(req("/en/rooms"));
    expect([307, 308]).toContain(res.status);
    expect(res.headers.get("location")).toMatch(/\/rooms$/);
  });
});
