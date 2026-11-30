---
name: yolmo-phase-workflow
description: Use at the start and end of every work session or phase on the Yolmo Hotel project, when asked "what's next", when running /next-phase or /phase-review, or when planning any multi-step task. Defines the read → plan → build → verify → log loop and how progress is tracked.
---
# Phase workflow

## Start of session (always)
1. Read `docs/PROGRESS.md` → current phase + next action + blockers.
2. Read that phase in `docs/PHASE_PROMPTS.md` and its listed skills.
3. Check `docs/OPEN_QUESTIONS.md` for answers this phase needs. If a blank blocks money/booking/legal/brand work,
   ask ONE short question and continue with non-blocked work meanwhile.

## Plan
- Write a numbered task list (TodoWrite) of small, testable steps (≤ 1 hour each).
- Show the plan. Proceed without waiting unless it changes schema, prices/payments, or brand decisions.

## Build loop (per task)
1. Write/adjust the test first for logic (services, price maths, hooks).
2. Implement the smallest change that passes.
3. Run the zero-error gate in the touched folder: `pnpm check`.
4. UI: check 360 / 768 / 1440 widths and keyboard navigation.
5. Commit with a conventional message.

## Verify phase exit
Go through the phase's **Exit** line and README "Exit check". Every item needs evidence: command output,
test counts, screenshot paths, Lighthouse numbers. If any item fails → fix, don't mark done.

## Log
Append to `docs/PROGRESS.md` (template at bottom of file), update the README phase table, then print:
"Next: Phase N+1 — <title>. Run /next-phase." Never start the next phase in the same turn unless asked.

## Rules of thumb
- Prefer boring, proven libraries. No new dependency without a one-line reason in the PR.
- If you go in circles on a bug for > 3 attempts, stop, summarise what you tried, form 2 hypotheses, add logging, test the cheapest one.
- Never delete tests to make CI pass. Never commit secrets. Never edit generated files by hand.
