# CI/CD & testing

## 1. Pipeline
```
PR → develop/main ──▶ ci.yml
                      ├─ frontend: install → lint → typecheck → unit (Vitest) → build (standalone)
                      ├─ backend:  install → lint → typecheck → migrate → schema-drift check → unit + integration (Postgres + Redis) → build
                      ├─ e2e (after both): Postgres → migrate → seed (+ demo experience sessions) → mock payment gateway
                      │   (backend/scripts/mock-gateway.ts: Khalti, eSewa, card) → API → built site → every Playwright test
                      └─ security: gitleaks, pnpm audit (high+)
merge → develop ──▶ deploy-staging.yml: build release in CI → Hostinger staging (migrate, switch, reload, smoke, auto-rollback)
                     └─▶ full Playwright suite (sandbox payments, axe) + Lighthouse CI against staging.yolmohotel.com
                ──▶ Vercel builds develop → client preview (e2e.yml runs @smoke only — it's a showcase)
merge → main ──▶ deploy-production.yml: waits for your approval → same release process → production smoke test
manual       ──▶ deploy-production.yml with an older SHA = rollback
nightly      ──▶ read-only E2E on production, backup check, dependency audit
```
Branch protection: `develop` and `main` require PR + green CI; `main` only accepts PRs from `develop` after staging E2E is green.

## 2. Test pyramid
| Layer | Tool | What | Target |
|---|---|---|---|
| Unit | Vitest | price calc, tax, promo, date/night maths (BS↔AD), formatters, Zod schemas, components (Testing Library) | 90% on `lib/` + services |
| Integration | Vitest + Supertest + real Postgres | every API route: happy path, validation error, auth/RBAC, not found | 85% backend |
| Concurrency | Vitest | 20 parallel holds for 1 last room → exactly 1 succeeds; 10 for 3 rooms → 3; 5 parties for 8 experience places → 2 | must pass |
| Payments | Vitest + mock gateway (real HTTP + signatures) | Khalti/eSewa/card happy paths, forged return URLs, tampered eSewa data, amount mismatch, outage → 503, duplicate callback, late payment after expiry (re-claim or NEEDS_ATTENTION), duplicate payment alert | must pass |
| Contract | zod-to-openapi | frontend client types generated from backend spec; CI fails on drift | — |
| E2E | Playwright on **staging** (Chromium, WebKit, mobile Safari/Chrome emulation); tag `@smoke` subset for the Vercel preview | search → select → pay (sandbox) → confirmation; experience booking; inquiry; admin login → edit rate → site updates; language switch | critical paths |
| A11y | @axe-core/playwright | every page, 0 serious/critical | 0 |
| Visual | Playwright screenshots | home, rooms, room detail, booking steps at 360/768/1440 | review diffs |
| Performance | Lighthouse CI (mobile, 4× CPU) on staging | budgets per page | ≥ 95 ×4 |
| Motion | Playwright trace + Chrome perf profile | no long tasks > 50 ms during scroll, reduced-motion snapshot identical content | must pass |
| Load | k6 | availability 100 rps, hold 20 rps for 5 min | p95 < 400 ms, 0 errors |
| Security | OWASP ZAP baseline on preview | headers, XSS, open redirects | 0 high |

## 3. System error testing (Phase 8 checklist)
- Gateway failure: Khalti/eSewa timeout, user cancels, callback arrives twice, callback never arrives (hold expires → refund flow/alert).
- DB down → API returns 503 + friendly frontend state; Redis down → app degrades (no cache) but works.
- Invalid/expired JWT, brute-force login, CSRF missing, oversized payloads, SQL/HTML injection strings in every field.
- Timezone edges: booking at 23:59 NPT, DST-free but server UTC; check-in on Nepali new year; BS calendar month ends.
- Price edges: 0 children, max occupancy, promo + voucher combined, 100% discount, currency switch mid-flow.
- Frontend: offline mode, slow 3G, JS disabled (marketing pages still readable), back button inside checkout, double-click on Pay.
- Email bounce / Resend down → queued retries with backoff, visible in admin.
- Error boundaries on every route segment (`error.tsx`), `not-found.tsx`, global error page with WhatsApp contact.

## 4. Definition of done (every task)
Code + tests + types green · no console errors · responsive checked at 360/768/1440 · a11y pass ·
copy in EN and NE keys · PROGRESS.md updated · screenshots in PR for UI.
