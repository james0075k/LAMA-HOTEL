import { describe, expect, it } from "vitest";
import { bookingRefPattern, bookingToken, newBookingRef, verifyBookingToken } from "./booking-ref";

describe("booking refs", () => {
  it("look like YLM- + 5 unambiguous characters", () => {
    for (let i = 0; i < 500; i++) expect(newBookingRef()).toMatch(bookingRefPattern);
  });
  it("never use 0, O, 1 or I", () => {
    const all = Array.from({ length: 2000 }, newBookingRef).join("").slice(4);
    expect(all).not.toMatch(/[01OI]/);
  });
});

describe("manage-booking tokens", () => {
  const secret = "x".repeat(40);
  it("verify for their own ref only", () => {
    const t = bookingToken("YLM-ABCDE", secret);
    expect(verifyBookingToken("YLM-ABCDE", t, secret)).toBe(true);
    expect(verifyBookingToken("YLM-ABCDF", t, secret)).toBe(false);
    expect(verifyBookingToken("YLM-ABCDE", t, "y".repeat(40))).toBe(false);
    expect(verifyBookingToken("YLM-ABCDE", "short", secret)).toBe(false);
  });
});
