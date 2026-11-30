import { describe, expect, it } from "vitest";
import { applyPercent, formatNPR, roundHalfEven, toPaisa } from "./money";

describe("toPaisa", () => {
  it.each([
    ["12500", 1_250_000],
    ["12500.5", 1_250_050],
    ["12500.05", 1_250_005],
    [12500.5, 1_250_050],
    ["0", 0],
    ["-10.25", -1025],
  ])("%s → %i paisa", (input, expected) => {
    expect(toPaisa(input)).toBe(expected);
  });

  it("rejects more than two decimals and garbage", () => {
    expect(() => toPaisa("1.234")).toThrow(RangeError);
    expect(() => toPaisa("NPR 5")).toThrow(RangeError);
  });

  it("is exact where floats are not (0.1 + 0.2)", () => {
    expect(toPaisa("0.10") + toPaisa("0.20")).toBe(toPaisa("0.30"));
  });
});

describe("roundHalfEven", () => {
  it.each([
    [2.5, 2],
    [3.5, 4],
    [2.4999, 2],
    [2.5001, 3],
    [-2.5, -2],
    [10, 10],
  ])("%d → %d", (v, r) => {
    expect(roundHalfEven(v)).toBe(r);
  });
});

describe("applyPercent", () => {
  it("13% VAT on NPR 12,500", () => {
    expect(applyPercent(1_250_000, 13)).toBe(162_500);
  });

  it("rounds a half paisa to even", () => {
    expect(applyPercent(5, 10)).toBe(0); // 0.5 → 0
    expect(applyPercent(15, 10)).toBe(2); // 1.5 → 2
  });

  it("refuses float amounts", () => {
    expect(() => applyPercent(10.5, 13)).toThrow(RangeError);
  });
});

describe("formatNPR", () => {
  it("formats paisa for emails and logs", () => {
    expect(formatNPR(1_250_000)).toBe("NPR 12,500");
    expect(formatNPR(1_250_050)).toBe("NPR 12,500.50");
  });
});
