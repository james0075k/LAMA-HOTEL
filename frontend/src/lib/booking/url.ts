/*
 * The booking flow lives in the URL (shareable, refresh-safe, back-button safe):
 *   /book?checkIn&checkOut&adults&children&rooms            → choose a room and rate
 *        &room=garden-room&plan=flex-bb[&promo=TEA10]        → add experiences
 *        &x=<slotId>:<guests>,…                              → (chosen experiences)
 *        &ref=YLM-XXXXX&token=…                               → details + pay (a hold exists)
 */

export type BookStep = "search" | "rooms" | "extras" | "details";

export interface BookState {
  checkIn: string | null;
  checkOut: string | null;
  adults: number;
  children: number;
  rooms: number;
  room: string | null;
  plan: string | null;
  promo: string | null;
  extras: { slotId: string; guests: number }[];
  ref: string | null;
  token: string | null;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const int = (v: string | null, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return v !== null && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};
const str = (v: string | null, re: RegExp) => (v !== null && re.test(v) ? v : null);

export function parseBook(params: URLSearchParams): BookState {
  const checkIn = str(params.get("checkIn"), ISO);
  const checkOut = str(params.get("checkOut"), ISO);
  const dates = checkIn !== null && checkOut !== null && checkOut > checkIn;
  return {
    checkIn: dates ? checkIn : null,
    checkOut: dates ? checkOut : null,
    adults: int(params.get("adults"), 1, 40, 2),
    children: int(params.get("children"), 0, 40, 0),
    rooms: int(params.get("rooms"), 1, 20, 1),
    room: str(params.get("room"), /^[a-z0-9-]{2,80}$/),
    plan: str(params.get("plan"), /^[A-Za-z0-9_-]{1,40}$/),
    promo: str(params.get("promo"), /^[A-Za-z0-9_-]{1,40}$/),
    extras: (params.get("x") ?? "")
      .split(",")
      .flatMap((part) => {
        const [slotId = "", guests = ""] = part.split(":");
        const g = Number(guests);
        return /^[A-Za-z0-9_-]{1,64}$/.test(slotId) && Number.isInteger(g) && g >= 1 && g <= 40
          ? [{ slotId, guests: g }]
          : [];
      })
      .slice(0, 6),
    ref: str(params.get("ref"), /^YLM-[2-9A-HJ-NP-Z]{5}$/),
    token: str(params.get("token"), /^[A-Za-z0-9_-]{10,100}$/),
  };
}

export function stepOf(s: BookState): BookStep {
  if (s.ref && s.token) return "details";
  if (!s.checkIn) return "search";
  if (s.room && s.plan) return "extras";
  return "rooms";
}

/** Build a /book query from a state (only meaningful keys, stable order). */
export function bookQuery(s: Partial<BookState>): string {
  const q = new URLSearchParams();
  if (s.checkIn) q.set("checkIn", s.checkIn);
  if (s.checkOut) q.set("checkOut", s.checkOut);
  if (s.adults !== undefined) q.set("adults", String(s.adults));
  if (s.children) q.set("children", String(s.children));
  if (s.rooms !== undefined && s.rooms > 1) q.set("rooms", String(s.rooms));
  if (s.room) q.set("room", s.room);
  if (s.plan) q.set("plan", s.plan);
  if (s.promo) q.set("promo", s.promo);
  if (s.extras?.length) q.set("x", s.extras.map((e) => `${e.slotId}:${String(e.guests)}`).join(","));
  if (s.ref) q.set("ref", s.ref);
  if (s.token) q.set("token", s.token);
  return q.toString();
}

/** Same selection → same key → the API returns the same hold (double clicks, back/forward, refresh). */
export function selectionSignature(s: BookState): string {
  return [
    s.checkIn,
    s.checkOut,
    s.adults,
    s.children,
    s.rooms,
    s.room,
    s.plan,
    s.promo ?? "",
    bookQuery({ extras: s.extras }),
  ].join("|");
}

/** Nights between two ISO dates. */
export function nightsOf(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / 86_400_000);
}
