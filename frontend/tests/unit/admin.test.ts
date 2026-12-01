import { describe, expect, it } from "vitest";
import { safeNext } from "@/components/admin/login-form";
import { idOf } from "@/components/admin/kit";
import { addDays, bs, npr, paisaToRupeesInput, rupeesToPaisa, todayNepal } from "@/lib/admin/format";

describe("post-login redirect (no open redirect)", () => {
  it.each([
    ["/admin/bookings?status=CONFIRMED", "/admin/bookings?status=CONFIRMED"],
    ["/admin", "/admin"],
    [null, "/admin"],
    ["https://evil.example/admin", "/admin"],
    ["//evil.example/admin", "/admin"],
    ["/admin/../../evil", "/admin"],
    ["/admin/%2e%2e/evil", "/admin"],
    ["/rooms", "/admin"],
    ["/admin\\@evil.example", "/admin"],
  ])("%s → %s", (input, out) => {
    // Paths stay on this site; anything else falls back to /admin.
    expect(safeNext(input)).toBe(out);
    expect(safeNext(input).startsWith("/admin")).toBe(true);
    expect(safeNext(input).startsWith("//")).toBe(false);
  });
});

describe("money in admin", () => {
  it.each([
    ["12500", 1_250_000],
    ["12,500", 1_250_000],
    ["12500.5", 1_250_050],
    ["12500.05", 1_250_005],
    [" 99 ", 9_900],
  ])("rupees %s → %i paisa", (input, paisa) => {
    expect(rupeesToPaisa(input)).toBe(paisa);
  });
  it.each(["", "abc", "-5", "1.234", "1e5"])("rejects %s", (input) => {
    expect(rupeesToPaisa(input)).toBeNull();
  });
  it("formats and round-trips", () => {
    expect(npr(3_107_500)).toBe("NPR 31,075");
    expect(npr(1_550)).toBe("NPR 15.50");
    expect(npr(-1_000_000)).toBe("−NPR 10,000");
    expect(paisaToRupeesInput(1_250_050)).toBe("12500.50");
    expect(paisaToRupeesInput(null)).toBe("");
  });
});

describe("dates in admin", () => {
  it("knows today's date in Nepal, not UTC", () => {
    expect(todayNepal(new Date("2026-03-14T18:14:00Z"))).toBe("2026-03-14");
    expect(todayNepal(new Date("2026-03-14T18:15:00Z"))).toBe("2026-03-15");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("shows the Bikram Sambat date beside AD", () => {
    expect(bs("2026-04-14")).toMatch(/^Baisakh 1, 2083$/);
  });
});

describe("idOf", () => {
  it("returns the id only for a real item", () => {
    expect(idOf({ id: "x" })).toBe("x");
    expect(idOf("new")).toBe("");
    expect(idOf(null)).toBe("");
  });
});
