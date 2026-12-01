import { describe, expect, it } from "vitest";
import { nightlyPrices, priceStay, promoDiscount, type PriceInput } from "./pricing";

const NPR = (rupees: number) => rupees * 100;
const tax = { serviceChargePercent: 10, vatPercent: 13 };

/*
 * Every expected total below is worked out by hand:
 *   subtotal = rooms + extras − promo + add-ons; service = 10 % of subtotal; VAT = 13 % of (subtotal + service);
 *   total = subtotal + service + VAT − voucher.
 */
describe("priceStay — totals", () => {
  const cases: [string, PriceInput, number][] = [
    // 25,000 → +2,500 → VAT 13 % of 27,500 = 3,575 → 31,075
    ["1 room × 2 nights at NPR 12,500", { nightlyPaisa: [NPR(12500), NPR(12500)], rooms: 1, ...tax }, NPR(31075)],
    // 12,500 → +1,250 → VAT of 13,750 = 1,787.50 → 15,537.50
    ["1 room × 1 night", { nightlyPaisa: [NPR(12500)], rooms: 1, ...tax }, 1_553_750],
    // (10,000 + 12,000) × 3 = 66,000 → +6,600 → VAT of 72,600 = 9,438 → 82,038
    [
      "3 rooms × 2 nights with a season override",
      { nightlyPaisa: [NPR(10000), NPR(12000)], rooms: 3, ...tax },
      NPR(82038),
    ],
    // 25,000 − 2,500 = 22,500 → +2,250 → VAT of 24,750 = 3,217.50 → 27,967.50
    ["10 % promo", { nightlyPaisa: [NPR(12500), NPR(12500)], rooms: 1, promo: { percentOff: 10 }, ...tax }, 2_796_750],
    // 25,000 − 5,000 = 20,000 → +2,000 → VAT of 22,000 = 2,860 → 24,860
    [
      "NPR 5,000 off promo",
      { nightlyPaisa: [NPR(12500), NPR(12500)], rooms: 1, promo: { amountOffPaisa: NPR(5000) }, ...tax },
      NPR(24860),
    ],
    [
      "100 % promo, nothing else → free",
      { nightlyPaisa: [NPR(9000)], rooms: 1, promo: { percentOff: 100 }, ...tax },
      0,
    ],
    [
      "fixed promo larger than the stay is capped at the stay",
      { nightlyPaisa: [NPR(9000)], rooms: 1, promo: { amountOffPaisa: NPR(50000) }, ...tax },
      0,
    ],
    // stay free; add-on 500 → +50 → VAT of 550 = 71.50 → 621.50
    [
      "100 % promo never discounts add-ons",
      {
        nightlyPaisa: [NPR(9000)],
        rooms: 1,
        promo: { percentOff: 100 },
        addOns: [{ label: "Tea tasting", unitPaisa: NPR(500), qty: 1 }],
        ...tax,
      },
      62_150,
    ],
    // 12,500 + 2 × 1,500 = 15,500 → +1,550 → VAT of 17,050 = 2,216.50 → 19,266.50
    [
      "room + 2 × tea tasting add-on",
      {
        nightlyPaisa: [NPR(12500)],
        rooms: 1,
        addOns: [{ label: "Tea tasting", unitPaisa: NPR(1500), qty: 2 }],
        ...tax,
      },
      1_926_650,
    ],
    // experiences only: 3,000 → +300 → VAT of 3,300 = 429 → 3,729
    [
      "experience-only order (no nights)",
      { nightlyPaisa: [], rooms: 0, addOns: [{ label: "Cheese tasting", unitPaisa: NPR(1500), qty: 2 }], ...tax },
      NPR(3729),
    ],
    // 12,500 + 1,000 extras = 13,500 → +1,350 → VAT of 14,850 = 1,930.50 → 16,780.50
    [
      "extra guest fees are part of the stay",
      { nightlyPaisa: [NPR(12500)], rooms: 1, extraGuestsPaisa: NPR(1000), ...tax },
      1_678_050,
    ],
    // promo on stay incl. extras: 13,500 − 1,350 = 12,150 → +1,215 → VAT of 13,365 = 1,737.45 → 15,102.45
    [
      "percent promo covers extra guest fees too",
      { nightlyPaisa: [NPR(12500)], rooms: 1, extraGuestsPaisa: NPR(1000), promo: { percentOff: 10 }, ...tax },
      1_510_245,
    ],
    // 31,075 − 5,000 voucher = 26,075
    [
      "voucher is taken off the final total",
      { nightlyPaisa: [NPR(12500), NPR(12500)], rooms: 1, voucherPaisa: NPR(5000), ...tax },
      NPR(26075),
    ],
    [
      "voucher larger than the total → nothing due",
      { nightlyPaisa: [NPR(12500)], rooms: 1, voucherPaisa: NPR(100000), ...tax },
      0,
    ],
    // promo first (27,967.50 as above), then voucher 2,000 → 25,967.50
    [
      "promo then voucher",
      { nightlyPaisa: [NPR(12500), NPR(12500)], rooms: 1, promo: { percentOff: 10 }, voucherPaisa: NPR(2000), ...tax },
      2_596_750,
    ],
    [
      "no service charge, no VAT",
      { nightlyPaisa: [NPR(8000)], rooms: 1, serviceChargePercent: 0, vatPercent: 0 },
      NPR(8000),
    ],
    // 10,000 → service 12.5 % = 1,250 → VAT 13 % of 11,250 = 1,462.50 → 12,712.50
    [
      "decimal service-charge percentage",
      { nightlyPaisa: [NPR(10000)], rooms: 1, serviceChargePercent: 12.5, vatPercent: 13 },
      1_271_250,
    ],
    [
      "zero-quantity add-ons are ignored",
      {
        nightlyPaisa: [NPR(100)],
        rooms: 1,
        addOns: [{ label: "x", unitPaisa: 999, qty: 0 }],
        serviceChargePercent: 0,
        vatPercent: 0,
      },
      NPR(100),
    ],
    // 7 nights × 2 rooms × 9,000 = 126,000 → +12,600 → VAT of 138,600 = 18,018 → 156,618
    ["2 rooms × 7 nights", { nightlyPaisa: Array<number>(7).fill(NPR(9000)), rooms: 2, ...tax }, NPR(156618)],
  ];

  it.each(cases)("%s", (_name, input, total) => {
    expect(priceStay(input).totalPaisa).toBe(total);
  });
});

describe("priceStay — lines", () => {
  it("returns the lines the guest sees, in order, with discounts negative", () => {
    const b = priceStay({
      nightlyPaisa: [NPR(12500), NPR(12500)],
      rooms: 1,
      promo: { percentOff: 10 },
      addOns: [{ label: "Tea tasting", unitPaisa: NPR(1500), qty: 2 }],
      voucherPaisa: NPR(1000),
      ...tax,
    });
    expect(b.lines.map((l) => [l.kind, l.label, l.amountPaisa])).toEqual([
      ["rooms", "1 room × 2 nights", NPR(25000)],
      ["promo", "Promo code", -NPR(2500)],
      ["addOn", "Tea tasting × 2", NPR(3000)],
      ["serviceCharge", "Service charge 10%", NPR(2550)],
      ["vat", "VAT 13%", 364_650],
      ["voucher", "Gift voucher", -NPR(1000)],
    ]);
    // Lines always add up to the total.
    expect(b.lines.reduce((s, l) => s + l.amountPaisa, 0)).toBe(b.totalPaisa);
  });

  it("pluralises rooms and nights", () => {
    expect(priceStay({ nightlyPaisa: [1, 1, 1], rooms: 2, ...tax }).lines[0]?.label).toBe("2 rooms × 3 nights");
  });

  it("omits zero lines (no promo, no tax)", () => {
    const b = priceStay({ nightlyPaisa: [NPR(100)], rooms: 1, serviceChargePercent: 0, vatPercent: 0 });
    expect(b.lines.map((l) => l.kind)).toEqual(["rooms"]);
  });

  it("only uses the part of a voucher that is needed", () => {
    expect(priceStay({ nightlyPaisa: [NPR(100)], rooms: 1, voucherPaisa: NPR(1000), ...tax }).voucherPaisa).toBe(
      12_430,
    );
  });
});

describe("rounding (half-even, once per line)", () => {
  const svc = (subtotal: number) =>
    priceStay({ nightlyPaisa: [subtotal], rooms: 1, serviceChargePercent: 10, vatPercent: 0 }).serviceChargePaisa;
  it.each([
    [5, 0], // 0.5 → 0 (even)
    [15, 2], // 1.5 → 2
    [25, 2], // 2.5 → 2
    [35, 4], // 3.5 → 4
    [14, 1], // 1.4 → 1
    [16, 2], // 1.6 → 2
  ])("10 %% of %i paisa → %i", (subtotal, expected) => {
    expect(svc(subtotal)).toBe(expected);
  });

  it("rounds a percent promo half-even too", () => {
    expect(promoDiscount(25, { percentOff: 10 })).toBe(2);
    expect(promoDiscount(35, { percentOff: 10 })).toBe(4);
  });
});

describe("invalid input is rejected, never priced", () => {
  it.each<[string, PriceInput]>([
    ["negative nightly price", { nightlyPaisa: [-1], rooms: 1, ...tax }],
    ["fractional paisa", { nightlyPaisa: [100.5], rooms: 1, ...tax }],
    ["fractional rooms", { nightlyPaisa: [100], rooms: 1.5, ...tax }],
    ["negative VAT", { nightlyPaisa: [100], rooms: 1, serviceChargePercent: 10, vatPercent: -1 }],
    ["negative voucher", { nightlyPaisa: [100], rooms: 1, voucherPaisa: -5, ...tax }],
    ["negative add-on qty", { nightlyPaisa: [100], rooms: 1, addOns: [{ label: "x", unitPaisa: 1, qty: -1 }], ...tax }],
    ["promo with both kinds", { nightlyPaisa: [100], rooms: 1, promo: { percentOff: 10, amountOffPaisa: 5 }, ...tax }],
    ["promo with neither kind", { nightlyPaisa: [100], rooms: 1, promo: {}, ...tax }],
    ["promo 0 %", { nightlyPaisa: [100], rooms: 1, promo: { percentOff: 0 }, ...tax }],
    ["promo over 100 %", { nightlyPaisa: [100], rooms: 1, promo: { percentOff: 101 }, ...tax }],
  ])("%s", (_name, input) => {
    expect(() => priceStay(input)).toThrow(RangeError);
  });
});

describe("nightlyPrices", () => {
  const overrides = new Map([
    ["2026-10-02", { pricePaisa: NPR(15000), closed: false }],
    ["2026-10-03", { pricePaisa: null, closed: true }],
  ]);

  it("uses the override for that date, else the base rate", () => {
    expect(nightlyPrices(["2026-10-01", "2026-10-02"], NPR(12000), overrides)).toEqual({
      prices: [NPR(12000), NPR(15000)],
      closedDates: [],
    });
  });

  it("reports closed dates (the stay can't be booked)", () => {
    expect(nightlyPrices(["2026-10-02", "2026-10-03"], NPR(12000), overrides).closedDates).toEqual(["2026-10-03"]);
  });
});
