import { describe, expect, it } from "vitest";
import { addDaysIso, dateOnly, isoOf, todayInNepal } from "./dates";

describe("todayInNepal", () => {
  it("is already tomorrow in Ilam at 18:30 UTC (UTC+5:45)", () => {
    expect(todayInNepal(new Date("2026-03-14T18:30:00Z"))).toBe("2026-03-15");
  });

  it("is still today at 18:14 UTC (23:59 in Nepal)", () => {
    expect(todayInNepal(new Date("2026-03-14T18:14:00Z"))).toBe("2026-03-14");
  });
});

describe("date helpers", () => {
  it("adds days across month ends", () => {
    expect(addDaysIso("2026-02-27", 3)).toBe("2026-03-02");
  });

  it("round-trips a calendar date through @db.Date", () => {
    expect(isoOf(dateOnly("2026-04-14"))).toBe("2026-04-14");
  });
});
