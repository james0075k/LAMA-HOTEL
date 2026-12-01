"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { randomKey } from "./api";

/*
 * Booking cart state that doesn't belong in the URL (CLAUDE.md: Zustand for the booking cart only).
 * sessionStorage: survives refresh and the gateway round-trip, gone when the tab closes.
 */

export interface GuestDraft {
  name: string;
  email: string;
  phone: string;
  country: string;
}

interface BookingCart {
  /** Idempotency-Key per selection signature: the same selection always maps to the same hold. */
  holdKeys: Record<string, string>;
  /**
   * Idempotency-Key per payment attempt (`<ref>#<attempt>` + method): double clicks on Pay reuse the same payment;
   * after a failed attempt the attempt number changes, so the next click starts a fresh payment.
   */
  payKeys: Record<string, string>;
  /** The hold this tab currently owns (released when the guest changes their selection). */
  activeHold: { ref: string; token: string } | null;
  guest: GuestDraft;
  holdKeyFor: (signature: string) => string;
  payKeyFor: (attempt: string, provider: string) => string;
  setActiveHold: (hold: { ref: string; token: string } | null) => void;
  setGuest: (guest: GuestDraft) => void;
}

const lastEntries = (m: Record<string, string>, n: number) => Object.fromEntries(Object.entries(m).slice(-n));

export const useBookingCart = create<BookingCart>()(
  persist(
    (set, get) => ({
      holdKeys: {},
      payKeys: {},
      activeHold: null,
      guest: { name: "", email: "", phone: "", country: "" },
      holdKeyFor(signature) {
        const existing = get().holdKeys[signature];
        if (existing) return existing;
        const key = `h-${randomKey()}`;
        set({ holdKeys: { ...lastEntries(get().holdKeys, 9), [signature]: key } });
        return key;
      },
      payKeyFor(attempt, provider) {
        const id = `${attempt}:${provider}`;
        const existing = get().payKeys[id];
        if (existing) return existing;
        const key = `p-${randomKey()}`;
        set({ payKeys: { ...lastEntries(get().payKeys, 9), [id]: key } });
        return key;
      },
      setActiveHold(activeHold) {
        set({ activeHold });
      },
      setGuest(guest) {
        set({ guest });
      },
    }),
    { name: "yolmo-booking", storage: createJSONStorage(() => sessionStorage), version: 1 },
  ),
);
