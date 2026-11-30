import { describe, expect, it } from "vitest";
import { bsDay, formatBS, nightsBetween, toBS } from "@/lib/nepali-date";

describe("BS conversion", () => {
  // Nepali New Year 2083 BS (Baisakh 1) falls on 14 April 2026.
  const newYear = new Date(2026, 3, 14);

  it("converts Nepali New Year", () => {
    expect(toBS(newYear)).toEqual({ year: 2083, month: 1, day: 1 });
  });

  it("formats in English and Nepali", () => {
    expect(formatBS(newYear, "en")).toMatch(/Baisakh 1, 2083/);
    expect(formatBS(newYear, "ne")).toContain("२०८३");
  });

  it("gives the BS day for calendar cells", () => {
    expect(bsDay(newYear)).toBe("1");
    expect(bsDay(newYear, "ne")).toBe("१");
  });

  it("the day before is the last day of Chaitra 2082", () => {
    expect(toBS(new Date(2026, 3, 13))).toMatchObject({ year: 2082, month: 12 });
  });
});

describe("nightsBetween", () => {
  it("counts nights as [checkIn, checkOut)", () => {
    expect(nightsBetween(new Date(2026, 2, 12), new Date(2026, 2, 14))).toBe(2);
  });

  it("is not thrown off by month boundaries", () => {
    expect(nightsBetween(new Date(2026, 2, 30), new Date(2026, 3, 2))).toBe(3);
  });
});
