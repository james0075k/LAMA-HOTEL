import { describe, expect, it } from "vitest";
import { calendarFile } from "@/components/booking/booking-confirmation";
import type { BookingView } from "@/lib/booking/api";
import { todayInNepal } from "@/lib/booking/today";
import { bookQuery, nightsOf, parseBook, selectionSignature, stepOf } from "@/lib/booking/url";

const parse = (q: string) => parseBook(new URLSearchParams(q));

describe("booking URL state", () => {
  it("walks the steps as the URL fills in", () => {
    expect(stepOf(parse(""))).toBe("search");
    expect(stepOf(parse("checkIn=2026-04-10&checkOut=2026-04-12"))).toBe("rooms");
    expect(stepOf(parse("checkIn=2026-04-10&checkOut=2026-04-12&room=garden-room&plan=flex-bb"))).toBe("extras");
    expect(stepOf(parse("ref=YLM-7KQ2M&token=abcdefghijklmnop"))).toBe("details");
  });

  it("ignores reversed dates, out-of-range numbers and malformed values", () => {
    const s = parse("checkIn=2026-04-12&checkOut=2026-04-10&adults=99&children=-1&rooms=x&room=<script>&ref=YLM-00000");
    expect(s).toMatchObject({ checkIn: null, checkOut: null, adults: 2, children: 0, rooms: 1, room: null, ref: null });
  });

  it("round-trips through bookQuery", () => {
    const q =
      "checkIn=2026-04-10&checkOut=2026-04-12&adults=3&children=1&rooms=2&room=garden-room&plan=flex-bb&promo=TEA10&x=s1%3A2%2Cs2%3A1";
    const s = parse(q);
    expect(s.extras).toEqual([
      { slotId: "s1", guests: 2 },
      { slotId: "s2", guests: 1 },
    ]);
    expect(parse(bookQuery(s))).toEqual(s);
  });

  it("gives the same signature for the same selection, a new one when anything changes", () => {
    const a = parse("checkIn=2026-04-10&checkOut=2026-04-12&room=garden-room&plan=flex-bb");
    expect(selectionSignature(a)).toBe(selectionSignature({ ...a }));
    expect(selectionSignature(a)).not.toBe(selectionSignature({ ...a, adults: 1 }));
    expect(selectionSignature(a)).not.toBe(selectionSignature({ ...a, extras: [{ slotId: "s1", guests: 1 }] }));
  });

  it("counts nights", () => {
    expect(nightsOf("2026-04-10", "2026-04-12")).toBe(2);
    expect(nightsOf("2026-12-31", "2027-01-02")).toBe(2);
  });
});

describe("todayInNepal", () => {
  it("rolls over at midnight Nepal time (18:15 UTC), not UTC midnight", () => {
    expect(todayInNepal(new Date("2026-03-14T18:14:00Z"))).toBe("2026-03-14");
    expect(todayInNepal(new Date("2026-03-14T18:15:00Z"))).toBe("2026-03-15");
  });
});

describe("calendar file", () => {
  const v = {
    ref: "YLM-7KQ2M",
    checkIn: "2026-04-10",
    checkOut: "2026-04-12",
    stay: { roomType: { slug: "garden-room", name: "Garden Room" } },
    experiences: [
      { slug: "tea-tasting", name: "Tea tasting", startsAt: "2026-04-11T04:15:00.000Z", guests: 2, unitPaisa: 150_000 },
    ],
  } as unknown as BookingView;

  it("has an all-day stay event and a timed experience event", () => {
    const ics = calendarFile(v, "Yolmo Hotel");
    expect(ics).toContain("DTSTART;VALUE=DATE:20260410");
    expect(ics).toContain("DTEND;VALUE=DATE:20260412");
    expect(ics).toContain("DTSTART:20260411T041500Z");
    expect(ics).toContain("SUMMARY:Tea tasting — Yolmo Hotel (YLM-7KQ2M)");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
    // No private link in a file that may be shared.
    expect(ics).not.toContain("token");
  });
});
