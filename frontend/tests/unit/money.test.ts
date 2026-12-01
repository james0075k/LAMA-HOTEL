import { describe, expect, it } from "vitest";
import { formatEstimate, formatNPR } from "@/lib/money";

describe("formatNPR", () => {
  it("formats whole rupees without decimals", () => {
    expect(formatNPR(1_250_000)).toBe("NPR 12,500");
  });

  it("keeps paisa when present", () => {
    expect(formatNPR(1_250_050)).toBe("NPR 12,500.50");
  });

  it("handles zero", () => {
    expect(formatNPR(0)).toBe("NPR 0");
  });

  it("uses Devanagari digits and lakh grouping in Nepali", () => {
    expect(formatNPR(12_500_000, "ne")).toBe("रु १,२५,०००");
  });

  it("groups crores and keeps paisa in Nepali, identically on server and browser (no Intl)", () => {
    expect(formatNPR(1_234_567_850, "ne")).toBe("रु १,२३,४५,६७८.५०");
    expect(formatNPR(50_000, "ne")).toBe("रु ५००");
    expect(formatNPR(123_456_789_00)).toBe("NPR 123,456,789");
    expect(formatNPR(-1_050)).toBe("NPR -10.50");
  });

  it("refuses non-integer paisa (money is never a float)", () => {
    expect(() => formatNPR(12.5)).toThrow(RangeError);
  });
});

describe("formatEstimate", () => {
  it("rounds to whole units and marks it as approximate", () => {
    // NPR 12,500 at 0.0075 USD/NPR = 93.75 → 94
    expect(formatEstimate(1_250_000, "USD", 0.0075)).toBe("≈ USD 94");
  });

  it("rejects a non-positive rate", () => {
    expect(() => formatEstimate(100, "INR", 0)).toThrow(RangeError);
  });
});
