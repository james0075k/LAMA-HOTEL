---
description: Find the next Yolmo Hotel phase and run its prompt
---
Load the yolmo-phase-workflow skill. Read docs/PROGRESS.md and README.md to find the first phase that is not ✅.
Confirm the previous phase's exit criteria are really met (run `pnpm check` in both folders if they exist).
If not met, finish the previous phase first and say so.
Otherwise open that phase in docs/PHASE_PROMPTS.md, load the skills it lists, show a short task plan, and execute the phase prompt.
$ARGUMENTS
