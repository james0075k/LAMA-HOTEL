// zod/mini on the client: same validation, a fraction of the bundle (full zod stays server-side).
import * as z from "zod/mini";

/** Ilam bazaar (public town coordinates — not the hotel pin). */
export const ILAM = { lat: 26.9094, lng: 87.9282 } as const;

export const openMeteoSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    weather_code: z.number().check(z.int()),
  }),
});

export type WeatherKind = "clear" | "partly" | "cloudy" | "fog" | "rain" | "snow" | "storm";

/** WMO weather codes → our small set (https://open-meteo.com/en/docs). */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "rain";
}

export function openMeteoUrl(lat = ILAM.lat, lng = ILAM.lng): string {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: "temperature_2m,weather_code",
    timezone: "Asia/Kathmandu",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

/** Fetch + validate (third-party responses are a boundary → Zod). Returns null on any failure. */
export async function fetchIlamWeather(
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<{ tempC: number; kind: WeatherKind } | null> {
  try {
    const res = await fetcher(openMeteoUrl(), signal ? { signal } : undefined);
    if (!res.ok) return null;
    const parsed = openMeteoSchema.safeParse(await res.json());
    if (!parsed.success) return null;
    return {
      tempC: Math.round(parsed.data.current.temperature_2m),
      kind: weatherKind(parsed.data.current.weather_code),
    };
  } catch {
    return null;
  }
}
