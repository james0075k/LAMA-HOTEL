import { createHmac, randomInt } from "node:crypto";
import { safeEqual } from "./crypto";

/** Crockford base32 without 0/O/1/I (easy to read out on the phone). */
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/** "YLM-" + 5 characters, e.g. YLM-7KQ2M (32^5 ≈ 33.5 million). Collisions are retried by the caller (unique index). */
export function newBookingRef(): string {
  let s = "";
  for (let i = 0; i < 5; i++) s += ALPHABET.charAt(randomInt(ALPHABET.length));
  return `YLM-${s}`;
}

export const bookingRefPattern = /^YLM-[2-9A-HJ-NP-Z]{5}$/;

/**
 * Magic-link token for "manage booking": HMAC of the ref with a server secret (domain-separated). Stateless, can't be
 * guessed from the ref, and doesn't expire — the guest keeps the link from their confirmation email.
 */
export function bookingToken(ref: string, secret: string): string {
  return createHmac("sha256", secret).update(`booking-link:v1:${ref}`).digest("base64url").slice(0, 32);
}

export function verifyBookingToken(ref: string, token: string, secret: string): boolean {
  return safeEqual(bookingToken(ref, secret), token);
}
