/** Contact links built from settings. Empty or [[TODO]] values produce no link (never a broken one). */

const digits = (v: string) => v.replace(/[^\d+]/g, "");
const usable = (v: string | null | undefined): v is string => Boolean(v?.trim() && !v.includes("[[TODO"));

/** wa.me wants the number without "+" or spaces. */
export function whatsappHref(number: string | null | undefined, text?: string): string | null {
  if (!usable(number)) return null;
  const n = digits(number).replace(/^\+/, "");
  if (n.length < 7) return null;
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function viberHref(number: string | null | undefined): string | null {
  if (!usable(number)) return null;
  const n = digits(number);
  return n.replace(/^\+/, "").length < 7
    ? null
    : `viber://chat?number=${encodeURIComponent(n.startsWith("+") ? n : `+${n}`)}`;
}

export function telHref(number: string | null | undefined): string | null {
  if (!usable(number)) return null;
  const n = digits(number);
  return n.replace(/^\+/, "").length < 7 ? null : `tel:${n}`;
}

export function mailtoHref(email: string | null | undefined): string | null {
  return usable(email) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? `mailto:${email}` : null;
}

/* ── Map ─────────────────────────────────────────────────────────────────── */

const onHost = (hostname: string, host: string | RegExp) =>
  typeof host === "string" ? hostname === host || hostname.endsWith(`.${host}`) : host.test(hostname);

/** https link on one of the hosts (mirrors the API's check — links are rendered as hrefs, so check twice). */
function safeLink(url: string | null | undefined, hosts: readonly (string | RegExp)[]): string | null {
  if (!url?.trim()) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" && hosts.some((h) => onHost(u.hostname, h)) ? u.toString() : null;
  } catch {
    return null;
  }
}

const GOOGLE_HOSTS = [/(^|\.)google\.[a-z]{2,3}(\.[a-z]{2})?$/, "goo.gl", "g.page"] as const;

/** The hotel's Google Maps place link if it is a safe https Google link, else null. */
export const googlePlaceLink = (url: string | null | undefined): string | null => safeLink(url, GOOGLE_HOSTS);

/** Ilam bazaar — only used until the hotel's pin or address is saved. Kept here (not lib/weather) to avoid a cycle. */
const ILAM_TOWN = "26.9094,87.9282";

export interface MapTarget {
  /** pin = exact admin pin · address = Google geocodes the hotel's address · town = nothing saved yet */
  source: "pin" | "address" | "town";
  query: string;
  zoom: number;
}

/**
 * Where the map points: the admin pin (exact), else the hotel's real address (Google finds its listing or street),
 * else Ilam town. A [[TODO]] address is never sent to Google.
 */
export function mapTarget(
  hotel: {
    name: string;
    address: string;
    mapLat?: number | null;
    mapLng?: number | null;
    mapZoom: number;
  } | null,
): MapTarget {
  if (hotel?.mapLat != null && hotel.mapLng != null) {
    return { source: "pin", query: `${String(hotel.mapLat)},${String(hotel.mapLng)}`, zoom: hotel.mapZoom };
  }
  const address = hotel?.address
    .split(/\s*\n\s*/)
    .map((l) => l.trim())
    .filter(Boolean)
    .join(", ");
  if (hotel && address && usable(address) && address.length >= 5) {
    return { source: "address", query: `${hotel.name}, ${address}`, zoom: hotel.mapZoom };
  }
  return { source: "town", query: ILAM_TOWN, zoom: 13 };
}

/** Embed URL (keyless Google Maps, marker at the query) and the "Open in Google Maps" link. */
export function mapLinks({ query, zoom, placeUrl }: { query: string; zoom: number; placeUrl?: string | null }): {
  embed: string;
  open: string;
} {
  const q = encodeURIComponent(query);
  return {
    embed: `https://www.google.com/maps?q=${q}&z=${String(zoom)}&output=embed`,
    open: googlePlaceLink(placeUrl) ?? `https://www.google.com/maps/search/?api=1&query=${q}`,
  };
}

const coords = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;

/**
 * Read a pin from what staff paste: "26.91, 87.92" or a Google Maps URL (place pin `!3d…!4d…`, view centre `@lat,lng`,
 * or `q=` / `query=` / `ll=`). Short links (maps.app.goo.gl) carry no coordinates → null.
 */
export function parseMapLocation(input: string): { lat: number; lng: number } | null {
  const text = decodeURIComponent(input.trim());
  const num = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
  const patterns = [
    new RegExp(String.raw`!3d${num}!4d${num}`), // exact place pin — beats the view centre
    new RegExp(String.raw`[?&](?:q|query|ll|center)=${num},\s*${num}`),
    new RegExp(String.raw`@${num},${num}`),
    new RegExp(String.raw`^${num}\s*,\s*${num}$`),
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m?.[1] && m[2]) return coords(Number(m[1]), Number(m[2]));
  }
  return null;
}

/* ── Social ──────────────────────────────────────────────────────────────── */

export const SOCIAL = [
  { key: "instagram", label: "Instagram", hosts: ["instagram.com"] },
  { key: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com"] },
  { key: "tiktok", label: "TikTok", hosts: ["tiktok.com"] },
  { key: "youtube", label: "YouTube", hosts: ["youtube.com", "youtu.be"] },
  { key: "tripadvisor", label: "Tripadvisor", hosts: [/(^|\.)tripadvisor\.[a-z]{2,3}(\.[a-z]{2})?$/] },
  { key: "googleReviews", label: "Google reviews", hosts: GOOGLE_HOSTS },
] as const;

export type SocialKey = (typeof SOCIAL)[number]["key"];

/** Profiles worth showing, in display order. Empty or unsafe links are skipped (never a broken or foreign link). */
export function socialLinks(
  social: Partial<Record<SocialKey, string>> | null | undefined,
): { key: SocialKey; label: string; href: string }[] {
  if (!social) return [];
  return SOCIAL.flatMap(({ key, label, hosts }) => {
    const href = safeLink(social[key], hosts);
    return href ? [{ key, label, href }] : [];
  });
}
