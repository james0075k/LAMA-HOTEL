import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn (tailwind-merge with Yolmo tokens)", () => {
  it("keeps a token font size AND a colour (regression: invisible button text)", () => {
    const out = cn("text-body text-mist");
    expect(out).toContain("text-body");
    expect(out).toContain("text-mist");
  });

  it("still lets a later font-size token win over an earlier one", () => {
    expect(cn("text-body", "text-lead")).toBe("text-lead");
  });

  it("merges custom radius tokens", () => {
    expect(cn("rounded-card", "rounded-glass")).toBe("rounded-glass");
  });

  it("lets a className override a colour", () => {
    expect(cn("text-ink", "text-mist")).toBe("text-mist");
  });
});
