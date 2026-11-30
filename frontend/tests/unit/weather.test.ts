import { describe, expect, it, vi } from "vitest";
import { fetchIlamWeather, weatherKind } from "@/lib/weather";

const ok = (body: unknown) => vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));

describe("weatherKind", () => {
  it.each([
    [0, "clear"],
    [2, "partly"],
    [3, "cloudy"],
    [45, "fog"],
    [61, "rain"],
    [73, "snow"],
    [95, "storm"],
  ])("maps WMO code %i to %s", (code, kind) => {
    expect(weatherKind(code)).toBe(kind);
  });
});

describe("fetchIlamWeather", () => {
  it("returns rounded temperature and kind", async () => {
    const f = ok({ current: { temperature_2m: 13.6, weather_code: 45 } });
    await expect(fetchIlamWeather(f)).resolves.toEqual({ tempC: 14, kind: "fog" });
    expect(String(f.mock.calls[0]?.[0])).toContain("timezone=Asia%2FKathmandu");
  });

  it("returns null when the payload shape is wrong (validated boundary)", async () => {
    await expect(fetchIlamWeather(ok({ current: { temperature_2m: "warm" } }))).resolves.toBeNull();
  });

  it("returns null on HTTP errors and network failures", async () => {
    await expect(fetchIlamWeather(vi.fn().mockResolvedValue(new Response("", { status: 500 })))).resolves.toBeNull();
    await expect(fetchIlamWeather(vi.fn().mockRejectedValue(new TypeError("offline")))).resolves.toBeNull();
  });
});
