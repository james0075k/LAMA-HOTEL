---
name: yolmo-testing-qa
description: Use when writing tests, fixing bugs, running /qa, doing error/edge-case testing, load or security testing, accessibility checks, or preparing the QA report for Yolmo Hotel.
---
# Testing & QA
Plan: `docs/CICD_TESTING.md`.

## Bug-fix protocol
1. Reproduce with a failing test (unit, integration or Playwright) — commit-worthy.
2. Find root cause (not symptom). Write it in one sentence in the PR.
3. Fix, test passes, run full `pnpm check`. Search codebase for the same pattern elsewhere.

## Test style
- Arrange/Act/Assert, one behaviour per test, names read as sentences: `it('rejects a hold when the last room is taken')`.
- Integration tests use a real Postgres (docker / CI service), truncated between tests, factories in `tests/fixtures`.
- Freeze time with `vi.useFakeTimers()` for holds/cancellations; set TZ explicitly.
- Playwright: role/label selectors (`getByRole`), no CSS selectors, no `waitForTimeout`. Mock gateway server for payments.
- Every Playwright page test also runs `checkA11y` (axe), fails on serious/critical.

## /qa command output format
```
QA — <date>
frontend: lint ✓ types ✓ unit 212/212 ✓ build ✓
backend:  lint ✓ types ✓ tests 318/318 ✓ coverage 88% ✓ build ✓
e2e: 41/41 ✓ (chromium, webkit, mobile)  a11y: 0 serious
lighthouse (home/rooms/room/book): 98/100/100/100 …
open issues: none | list with severity
```
Severity: P1 money/booking/data loss/security · P2 broken flow, no workaround · P3 workaround exists · P4 cosmetic.
