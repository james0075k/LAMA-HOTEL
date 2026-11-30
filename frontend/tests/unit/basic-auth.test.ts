import { describe, expect, it } from "vitest";
import { isAuthorized } from "@/lib/basic-auth";

const header = (s: string) => `Basic ${btoa(s)}`;

describe("isAuthorized", () => {
  it("allows everything when auth is off", () => {
    expect(isAuthorized(null, undefined)).toBe(true);
  });

  it("accepts the right credentials", () => {
    expect(isAuthorized(header("client:tea-leaf"), "client:tea-leaf")).toBe(true);
  });

  it("rejects a missing header, wrong password, or wrong scheme", () => {
    expect(isAuthorized(null, "client:tea-leaf")).toBe(false);
    expect(isAuthorized(header("client:wrong"), "client:tea-leaf")).toBe(false);
    expect(isAuthorized("Bearer abc", "client:tea-leaf")).toBe(false);
  });

  it("rejects malformed base64 without throwing", () => {
    expect(isAuthorized("Basic %%%", "client:tea-leaf")).toBe(false);
  });
});
