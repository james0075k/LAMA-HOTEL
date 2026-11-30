---
description: Run the full zero-error gate across frontend and backend
---
Load yolmo-testing-qa. In frontend/ and backend/ run lint, typecheck, tests (with coverage), build. If Playwright is set up and the
dev servers can start, run e2e + axe. Print the report in the format defined in the skill. For any failure, find the root cause and
propose (or, if trivial and safe, apply) the fix, then re-run.
