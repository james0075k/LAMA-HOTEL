---
name: yolmo-booking-engine
description: Use for anything touching availability, prices, taxes, rate plans, holds, bookings, cancellations, experience slots, promo codes, vouchers, add-ons, packages, or payments (Khalti, eSewa, card gateway) on Yolmo Hotel. Contains the anti-double-booking and payment verification rules.
---
# Booking engine & payments
Read `docs/ARCHITECTURE.md §5` first. These rules are absolute.

## Inventory
- Inventory = `RoomNight(roomId, date)` rows with `@@unique([roomId, date])`. A night is taken if a row exists with
  `bookingId != null` OR `holdExpiresAt > now()`.
- Hold = insert rows for every night of the stay inside ONE transaction; on unique violation (P2002) try the next free room of
  that type; none left → `ROOM_UNAVAILABLE` (409). Holds last 15 minutes (Setting `holdMinutes`).
- Confirm = set `bookingId`, null `holdExpiresAt`, in the same transaction as marking Payment PAID.
- Expire worker every minute deletes stale hold rows and marks Booking `EXPIRED`. Must be idempotent.
- Experience capacity: conditional `UPDATE … WHERE booked + n <= capacity`; check affected rows.

## Pricing (pure functions in `backend/src/modules/rates/pricing.ts`, 100% unit-tested)
nightly = RateOverride(date) ?? RatePlan base → × rooms → + extra guest fees → − promo (percent or amount, never below 0)
→ + add-ons → service charge (Setting %, on subtotal) → VAT 13% (Setting, on subtotal + service charge) → − voucher (applied last).
All integers in paisa; round half-even once per line. Return a line-item breakdown — the UI shows exactly what the server computed;
the client never computes prices it charges.

## Payments
- One interface: `PaymentProvider { initiate(booking, payment): RedirectInfo; verify(payload): VerifiedResult; refund?(...) }`.
- **Khalti ePayment v2:** POST `/epayment/initiate/` (amount in paisa, `purchase_order_id` = payment.id, return_url) → redirect to
  `payment_url` → on return call `/epayment/lookup/` with `pidx`; only `status === "Completed"` and matching amount confirms.
- **eSewa ePay v2:** signed form POST (HMAC-SHA256 over `total_amount,transaction_uuid,product_code` with secret, base64);
  amount in rupees; on success decode base64 `data`, verify signature, then call status-check API; only `COMPLETE` confirms.
- **Cards:** gateway hosted page only (never touch card numbers); verify via webhook signature.
- Never trust redirect query params alone. Always compare amount + currency + our id. Callbacks idempotent via
  `Payment.idempotencyKey`; a second callback for a PAID payment returns 200 and does nothing.
- If payment verifies after the hold expired: try to re-claim the same nights; if impossible → mark `NEEDS_ATTENTION`, alert staff, auto-email guest.
- Sandbox keys in dev/CI; live keys only in production env. Mock gateway server for Playwright.

## Cancellations
Follow RatePlan (`refundable`, `cancellationDays`). Free-cancel deadline computed in Asia/Kathmandu. Refunds are recorded as
Payment rows with negative amount + staff action in admin (gateway refund API where available).

## Tests that must exist
pricing table tests (≥ 30 cases incl. promo+voucher, 100% discount, multi-room, season overrides) · 20 parallel holds for the last room
→ exactly 1 success · duplicate callback · amount mismatch rejected · hold expiry · cancellation windows around midnight NPT.
