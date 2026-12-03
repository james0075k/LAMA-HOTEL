# QA report — Yolmo Hotel (Phase 8)

Status: **in progress — not signed off.** Local part started 2026-12-03 on `feature/phase-8-qa`.
Most of Phase 8 has to run against **staging on Hostinger** (Nginx, PM2 cluster, Postgres, Redis), which doesn't exist
yet (see `docs/OPEN_QUESTIONS.md`). This report separates what is proven locally from what still needs staging.

Severity: P1 money/booking/data loss/security · P2 broken flow, no workaround · P3 workaround exists · P4 cosmetic.

## 1. Bugs found in Phase 8

| # | Sev | Bug | Root cause | Fix | Test |
|---|---|---|---|---|---|
| 1 | P2 | With Redis down, every enquiry, dining request, newsletter sign-up and booking email step **hung** (>30 s, until the proxy timed out) after the row was saved → guest sees an error, resubmits, duplicates. | BullMQ's `queue.add()` waits for its own Redis connection forever. | Mail producer has its own fail-fast connection; `add()` only when it is ready, else direct SMTP send (no retries). No pending `add()` can replay after recovery. | `tests/integration/redis-down.test.ts` (failed at 30 s before, passes after); `redis.test.ts` asserts the fallback is unused when Redis is up (CI). |
| 3 | P2 | **Open.** React hydration error #418 (server HTML ≠ client render) on /rooms, /private-dining-events, /ne/rooms, /ne/dining in the **production build** — React discards the server HTML and re-renders, hurting LCP/CLS on the pages that were below 95. Intermittent, worse under load. | Not found yet. Not reproducible in `next dev` (also at 6× CPU) → production-only, timing-dependent. Suspect: something deferred "after load/idle" in the Phase 7 perf pass being read during hydration. | — | `tests/e2e/pages.spec.ts` (fails: console error) |
| 2 | P3 | No error screen when a root layout itself throws (Next's bare default instead); no admin error boundary. | Only `[locale]/(site)/error.tsx` existed. | `app/global-error.tsx` (EN/NE by path, WhatsApp, works without CSS/intl) + `admin/(app)/error.tsx`. | `tests/unit/global-error.test.tsx` (copy can't drift from messages). |

## 2. CICD_TESTING §3 — system error checklist

✅ test exists and passes · 🟡 partly / local only · ⏳ needs staging or a running stack · ❌ gap

| Scenario | Status | Evidence |
|---|---|---|
| Gateway timeout / outage | ✅ | "a gateway outage is a clear 503, and the hold survives"; "turns an outage or a bad response into PAYMENT_UNAVAILABLE" |
| User cancels at gateway | ✅ | Khalti cancel keeps the hold; eSewa cancel lands on the failure URL |
| Callback arrives twice | ✅ | "a second callback for a PAID payment changes nothing and sends no second email" |
| Callback never arrives / late payment after expiry | ✅ | pending Khalti confirmed by recheck; NEEDS_ATTENTION cases in bookings + admin-ops tests |
| DB down → 503 + friendly frontend | ✅ / ⏳ | API: "is 503 with the error contract when the DB is down". Frontend state: verify on staging. |
| Redis down → degrades but works | ✅ | `redis-down.test.ts` (reads, enquiry, readyz 503 / healthz 200) — bug #1 |
| Invalid / expired JWT | ✅ | tampered token; expired after 15 min (added 2026-12-03) |
| Brute-force login | ✅ | "blocks an IP after 5 failed attempts in 15 minutes" |
| CSRF missing | ✅ | OpenAPI-driven: every staff mutation without the header is refused |
| Oversized payloads | ✅ | "returns PAYLOAD_TOO_LARGE above 100kb" |
| SQL/HTML injection in every field | 🟡 | Prisma parameterises all queries; mail escaping tested. **Gap:** no sweep of every public field — next task. |
| 23:59 NPT / UTC server | ✅ | "is still today at 18:14 UTC (23:59 in Nepal)"; rolls over at 18:15 UTC |
| Nepali new year / BS month ends | ✅ | "converts Nepali New Year"; "adds days across month ends" |
| 0 children, max occupancy | ✅ | "rejects too many guests for the rooms…" |
| Promo + voucher, 100 % discount | ✅ | pricing tests; "a 100 % promo confirms without a payment" |
| Currency switch mid-flow | 🟡 | estimate line tested; mid-flow switch → Playwright ⏳ |
| Offline, slow 3G, JS disabled | ⏳ | Playwright — needs the local stack or staging |
| Back button in checkout | ✅ / ⏳ | API: "an unpaid hold can be released by the guest (back button)"; browser flow ⏳ |
| Double-click on Pay | ✅ | "double-clicking Pay returns the same payment page and creates one payment" |
| Email down → queued retries with backoff | 🟡 | BullMQ 6 attempts, exponential backoff; SMTP failure never reaches the guest. **Gap (P3):** failed emails are only logged, not visible in admin as the spec asks — needs a schema + UI decision. |
| Error boundaries on every segment | ✅ | site, admin, global (bug #2) + localised `not-found.tsx` |

## 3. Playwright, local (2026-12-03, fresh `pnpm e2e:stack`, Chromium)
- 10 workers: 47 passed · 14 failed · 3 did not run. 10 of the failures were `page.goto` timeouts from overload:
  re-run with 2 workers → booking, design system and admin **19/19 passed**. `e2e:local` now uses 2 workers.
- The other 4 are bug #3 (hydration).

## 4. Suites that need staging (not started)
k6 load (availability 100 rps, hold 20 rps / 5 min; p95 < 400 ms) · OWASP ZAP baseline · cross-browser Playwright
(WebKit, mobile Safari) · visual regression baselines · motion checks (4× CPU, reduced motion) · PM2 reload under load
· rollback rehearsal · Lighthouse ≥ 95 ×4.

## 5. Residual risks
- A Redis connection that times out mid-`add()` may produce one duplicate email (accepted).
- Emails sent through the Redis-down fallback get no retries; if SMTP is also down, they are lost (logged).
- On this Windows laptop, stopping a background task can leave its node child running (holding ports or `.next`).
