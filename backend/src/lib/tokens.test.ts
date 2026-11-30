import { describe, expect, it } from "vitest";
import { ACCESS_TTL_SECONDS, signAccessToken, verifyAccessToken } from "./tokens";

const secret = "s".repeat(40);
const claims = { sub: "u1", sid: "s1", role: "OWNER" as const };

describe("access tokens", () => {
  it("round-trips claims", async () => {
    const tok = await signAccessToken(claims, secret);
    await expect(verifyAccessToken(tok, secret)).resolves.toEqual(claims);
  });

  it("expires after 15 minutes", async () => {
    const issued = new Date("2026-03-15T00:00:00Z");
    const tok = await signAccessToken(claims, secret, issued);
    const justBefore = new Date(issued.getTime() + (ACCESS_TTL_SECONDS - 5) * 1000);
    const after = new Date(issued.getTime() + (ACCESS_TTL_SECONDS + 5) * 1000);
    await expect(verifyAccessToken(tok, secret, justBefore)).resolves.toEqual(claims);
    await expect(verifyAccessToken(tok, secret, after)).resolves.toBeNull();
  });

  it("rejects another secret and garbage", async () => {
    const tok = await signAccessToken(claims, secret);
    await expect(verifyAccessToken(tok, "x".repeat(40))).resolves.toBeNull();
    await expect(verifyAccessToken("not.a.jwt", secret)).resolves.toBeNull();
  });
});
