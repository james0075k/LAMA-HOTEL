# Diagrams (PlantUML)

The `.puml` files are the source. The `.svg` next to each one is the rendered image that README and docs link to —
**re-render and commit the SVG whenever you change a `.puml`.**

| File | Shows |
|---|---|
| [01-system-architecture](01-system-architecture.svg) | Hostinger VPS (Nginx, PM2 web/api/worker, staging), PostgreSQL, Redis, Vercel preview, GitHub, external services |
| [02-booking-sequence](02-booking-sequence.svg) | Availability → hold (unique night lock) → checkout → gateway → server-side verify → confirm / expire |
| [03-booking-states](03-booking-states.svg) | `BookingStatus` lifecycle, incl. `NEEDS_ATTENTION` |
| [04-dev-workflow](04-dev-workflow.svg) | Feature branch → zero-error gate → CI → develop (staging + preview) → QA → main (production, auto-rollback) |
| [05-backend-layers](05-backend-layers.svg) | Middleware → route + Zod → controller → service → repo → DB, error contract |

## Preview in VS Code
Install the recommended **PlantUML** extension (`jebbs.plantuml`, listed in `.vscode/extensions.json`),
open a `.puml` file and press `Alt+D`.

## Render the SVGs (Windows PowerShell)
Needs Java 11+ (`java -version`). Graphviz is **not** needed — the diagrams use `!pragma layout smetana`.

```powershell
# once: download plantuml.jar somewhere outside the repo (it is git-ignored anyway)
Invoke-WebRequest https://github.com/plantuml/plantuml/releases/latest/download/plantuml.jar -OutFile $HOME\plantuml.jar

# from the repo root
java -jar $HOME\plantuml.jar -tsvg docs\diagrams\*.puml
```

Keep diagrams in step with `docs/ARCHITECTURE.md` (§1 system, §3 backend, §5 booking engine) and
`.github/workflows/`. Colours follow the tea-garden palette (`#3F5A3C` leaf, `#F4F1EA` mist).
