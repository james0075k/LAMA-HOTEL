import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startMockGateway, type MockGateway } from "../../../tests/mock-gateway/server";
import { parseEnv } from "../../config/env";
import {
  configuredProviders,
  esewaProvider,
  esewaSignature,
  khaltiProvider,
  mockCardProvider,
  paisaToRupees,
  rupeesToPaisa,
} from "./providers";

const SECRET = "8gBm/:&EnhH.1/q";
let gw: MockGateway;
beforeAll(async () => {
  gw = await startMockGateway({ esewaSecret: SECRET });
});
afterAll(async () => {
  await gw.close();
});
beforeEach(() => {
  gw.tamper.down = false;
  gw.tamper.khaltiAmountDelta = 0;
  gw.tamper.esewaAmountDelta = 0;
});

const customer = { name: "Asha", email: "a@example.com", phone: "+9779800000000" };

describe("amount conversion", () => {
  it.each([
    [1_250_000, "12500"],
    [1_050, "10.5"],
    [1_005, "10.05"],
    [99, "0.99"],
  ])("%i paisa → %s rupees", (paisa, rupees) => {
    expect(paisaToRupees(paisa)).toBe(rupees);
    expect(rupeesToPaisa(rupees)).toBe(paisa);
  });
  it("reads eSewa's echoed amounts", () => {
    expect(rupeesToPaisa("1,500.0")).toBe(150_000);
    expect(rupeesToPaisa(31075)).toBe(3_107_500);
    expect(rupeesToPaisa("abc")).toBeNaN();
  });
});

describe("Khalti", () => {
  const khalti = () =>
    khaltiProvider({
      secretKey: "k",
      baseUrl: `${gw.url}/khalti`,
      returnUrl: "http://site/v1/payments/khalti/return",
      websiteUrl: "http://site",
    });

  it("reports Initiated as pending and a cancelled payment as failed", async () => {
    const r = await khalti().initiate({ paymentId: "p1", bookingRef: "YLM-AAAAA", amountPaisa: 100_000, customer });
    const record = { id: "p1", providerRef: r.providerRef, amountPaisa: 100_000 };
    expect((await khalti().verify(record, {})).status).toBe("pending");
    const txn = gw.khalti.get(r.providerRef ?? "");
    if (txn) txn.status = "User canceled";
    expect(await khalti().verify(record, {})).toMatchObject({ status: "failed", reason: "User canceled" });
  });

  it("refuses a return whose pidx isn't this payment's, and payments without a pidx", async () => {
    expect((await khalti().verify({ id: "p", providerRef: "a", amountPaisa: 1 }, { pidx: "b" })).status).toBe("failed");
    expect((await khalti().verify({ id: "p", providerRef: null, amountPaisa: 1 }, {})).status).toBe("failed");
  });

  it("turns an outage or a bad response into PAYMENT_UNAVAILABLE", async () => {
    gw.tamper.down = true;
    await expect(
      khalti().initiate({ paymentId: "p2", bookingRef: "YLM-AAAAA", amountPaisa: 100_000, customer }),
    ).rejects.toMatchObject({ code: "PAYMENT_UNAVAILABLE", status: 503 });
    gw.tamper.down = false;
    const unreachable = khaltiProvider({
      secretKey: "k",
      baseUrl: "http://127.0.0.1:1",
      returnUrl: "x",
      websiteUrl: "x",
    });
    await expect(
      unreachable.initiate({ paymentId: "p3", bookingRef: "YLM-AAAAA", amountPaisa: 100_000, customer }),
    ).rejects.toMatchObject({ code: "PAYMENT_UNAVAILABLE" });
  });
});

describe("eSewa", () => {
  const esewa = () =>
    esewaProvider({
      productCode: "EPAYTEST",
      secretKey: SECRET,
      formUrl: `${gw.url}/esewa/form`,
      statusUrl: `${gw.url}/esewa/status`,
      successUrl: "http://site/v1/payments/esewa/return",
      failureUrl: (id) => `http://site/v1/payments/esewa/failed/${id}`,
    });
  const record = { id: "pay-1", providerRef: null, amountPaisa: 150_000 };
  const signed = (data: Record<string, string>) => {
    const names = "status,total_amount,transaction_uuid,product_code,signed_field_names";
    const full: Record<string, string | undefined> = { ...data, signed_field_names: names };
    const msg = names
      .split(",")
      .map((n) => `${n}=${full[n] ?? ""}`)
      .join(",");
    return Buffer.from(JSON.stringify({ ...full, signature: esewaSignature(msg, SECRET) })).toString("base64");
  };

  it("signs the form exactly as eSewa documents", async () => {
    const r = await esewa().initiate({ paymentId: "pay-1", bookingRef: "YLM-AAAAA", amountPaisa: 150_000, customer });
    expect(r.redirect.kind).toBe("form");
    if (r.redirect.kind !== "form") return;
    expect(r.redirect.fields.signature).toBe(
      esewaSignature("total_amount=1500,transaction_uuid=pay-1,product_code=EPAYTEST", SECRET),
    );
    expect(r.redirect.fields.failure_url).toBe("http://site/v1/payments/esewa/failed/pay-1");
  });

  it("rejects missing, unreadable, malformed and foreign data", async () => {
    expect((await esewa().verify(record, {})).status).toBe("failed");
    expect((await esewa().verify(record, { data: "%%%not-base64-json" })).status).toBe("failed");
    expect(
      (await esewa().verify(record, { data: Buffer.from(JSON.stringify({ hello: 1 })).toString("base64") })).status,
    ).toBe("failed");
    const other = signed({
      status: "COMPLETE",
      total_amount: "1500.0",
      transaction_uuid: "someone-else",
      product_code: "EPAYTEST",
    });
    expect(await esewa().verify(record, { data: other })).toMatchObject({
      status: "failed",
      reason: "eSewa data is for another payment",
    });
  });

  it("asks the status API: unknown transaction fails, pending stays pending", async () => {
    const mine = signed({
      status: "COMPLETE",
      total_amount: "1500.0",
      transaction_uuid: "pay-1",
      product_code: "EPAYTEST",
    });
    expect((await esewa().verify(record, { data: mine })).status).toBe("failed"); // NOT_FOUND at eSewa
    gw.esewa.set("pay-1", {
      uuid: "pay-1",
      totalAmount: "1500",
      productCode: "EPAYTEST",
      successUrl: "",
      failureUrl: "",
      status: "PENDING",
    });
    expect((await esewa().verify(record, { data: mine })).status).toBe("pending");
    gw.esewa.set("pay-1", {
      uuid: "pay-1",
      totalAmount: "1500",
      productCode: "EPAYTEST",
      successUrl: "",
      failureUrl: "",
      status: "COMPLETE",
    });
    expect((await esewa().verify(record, { data: mine })).status).toBe("paid");
    gw.tamper.esewaAmountDelta = -1;
    expect(await esewa().verify(record, { data: mine })).toMatchObject({ status: "failed" });
  });
});

describe("mock card", () => {
  const card = () =>
    mockCardProvider({ baseUrl: gw.url, returnUrl: (id) => `http://site/v1/payments/card/return/${id}` });
  it("open = pending, declined = failed, no session = failed, amount mismatch = failed", async () => {
    const r = await card().initiate({ paymentId: "c1", bookingRef: "YLM-AAAAA", amountPaisa: 5_000, customer });
    const rec = { id: "c1", providerRef: r.providerRef, amountPaisa: 5_000 };
    expect((await card().verify(rec, {})).status).toBe("pending");
    const s = gw.card.get(r.providerRef ?? "");
    if (s) s.status = "failed";
    expect((await card().verify(rec, {})).status).toBe("failed");
    if (s) s.status = "paid";
    expect((await card().verify({ ...rec, amountPaisa: 1 }, {})).status).toBe("failed");
    expect((await card().verify({ ...rec, providerRef: null }, {})).status).toBe("failed");
  });
});

describe("configuredProviders", () => {
  const base = {
    DATABASE_URL: "postgresql://x:y@localhost:5432/z",
    FRONTEND_URL: "https://yolmohotel.com/",
    JWT_ACCESS_SECRET: "x".repeat(32),
    JWT_REFRESH_SECRET: "x".repeat(32),
    TOTP_ENC_KEY: Buffer.alloc(32).toString("base64"),
  };
  it("offers only gateways with keys", () => {
    expect([...configuredProviders(parseEnv(base)).keys()]).toEqual([]);
    expect([
      ...configuredProviders(
        parseEnv({ ...base, KHALTI_SECRET_KEY: "k", ESEWA_PRODUCT_CODE: "EPAYTEST", ESEWA_SECRET_KEY: "s" }),
      ).keys(),
    ]).toEqual(["KHALTI", "ESEWA"]);
  });
  it("refuses the mock card gateway with live payments, and without its URL", () => {
    expect(() =>
      parseEnv({ ...base, PAYMENTS_MODE: "live", CARD_GATEWAY: "mock", MOCK_GATEWAY_URL: "http://x" }),
    ).toThrow(/CARD_GATEWAY/);
    expect(() => parseEnv({ ...base, CARD_GATEWAY: "mock" })).toThrow(/MOCK_GATEWAY_URL/);
  });
  it("uses live eSewa endpoints in live mode", async () => {
    const live = configuredProviders(
      parseEnv({ ...base, PAYMENTS_MODE: "live", ESEWA_PRODUCT_CODE: "M", ESEWA_SECRET_KEY: "s" }),
    ).get("ESEWA");
    const r = await live?.initiate({ paymentId: "p", bookingRef: "YLM-AAAAA", amountPaisa: 100, customer });
    expect(r?.redirect).toMatchObject({ kind: "form", action: "https://epay.esewa.com.np/api/epay/main/v2/form" });
    if (r?.redirect.kind === "form")
      expect(r.redirect.fields.success_url).toBe("https://yolmohotel.com/v1/payments/esewa/return");
  });
});
