---
description: Verify the current phase's exit criteria and update logs
---
Load yolmo-phase-workflow and yolmo-testing-qa. For the current phase in docs/PROGRESS.md, check every exit criterion in
docs/PHASE_PROMPTS.md and README.md with evidence (commands run, test counts, Lighthouse scores, screenshots).
Report a table: criterion | evidence | pass/fail. If all pass: mark ✅ in README, add a PROGRESS.md entry, and print the next phase title.
If anything fails: list fixes needed in priority order and do not mark done.
