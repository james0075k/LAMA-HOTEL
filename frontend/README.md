# frontend — Next.js 15 public site + /admin

Rules: `../CLAUDE.md` · structure: `../docs/ARCHITECTURE.md` §2 · design: `../docs/DESIGN_SYSTEM.md` (Phase 2).

## Quick start (Windows PowerShell)

```powershell
corepack enable                 # once; uses the pnpm version pinned in package.json
Copy-Item .env.example .env.local
pnpm install
pnpm dev                        # http://localhost:3000  (Nepali: /ne)
```

Browser calls to `/v1/*` are proxied to `API_PROXY_TARGET` (the local API on :4000) so they stay same-origin.

## Scripts

| Script                        | Does                                                                   |
| ----------------------------- | ---------------------------------------------------------------------- |
| `pnpm check`                  | lint → typecheck → test → build (the zero-error gate)                  |
| `pnpm test`                   | Vitest + Testing Library (`tests/unit`)                                |
| `pnpm e2e` / `pnpm e2e:smoke` | Playwright (`tests/e2e`); `@smoke` = safe against any environment      |
| `pnpm start:standalone`       | run the built `.next/standalone/server.js` exactly like PM2 on the VPS |
| `pnpm lhci`                   | Lighthouse CI against staging (used by the staging workflow)           |

Run E2E against a deployed site: `$env:BASE_URL="https://staging.yolmohotel.com"; $env:HTTP_BASIC_AUTH="user:pass"; pnpm e2e:smoke`

## Environments (`NEXT_PUBLIC_ENV`)

| Value        | Where            | Indexable                      | Banner | Basic auth                               |
| ------------ | ---------------- | ------------------------------ | ------ | ---------------------------------------- |
| `local`      | your laptop      | —                              | no     | no                                       |
| `preview`    | Vercel (develop) | **no** (`X-Robots-Tag` + meta) | yes    | middleware (`PREVIEW_BASIC_AUTH`)        |
| `staging`    | Hostinger        | **no**                         | yes    | Nginx (leave `PREVIEW_BASIC_AUTH` empty) |
| `production` | Hostinger        | yes                            | no     | no                                       |

`/admin` is always noindex.

## Gotchas (read before changing config)

- **`NEXT_PUBLIC_*`, rewrites and `cacheHandler` are fixed at build time** — CI builds staging and production separately.
- **`skipMiddlewareUrlNormalize: true` is required.** Without it, standalone Next 15 builds the middleware URL as
  `http://localhost:<port>`, which differs from the router origin (`HOSTNAME=127.0.0.1`), so next-intl's rewrite is
  proxied as an external URL (500 / redirect loop) and redirects leak `localhost` to browsers.
- **`.npmrc` uses `node-linker=hoisted`**: standalone output copies `node_modules`; pnpm symlinks fail on Windows
  without Developer Mode (EPERM). Hoisted behaves the same on Linux.
- **Pinned on purpose:** `next@15`, `next-intl@4.13.4` (later 4.x deprecates `setRequestLocale` for Next 16's
  `next/root-params`), `@fortedigital/nextjs-cache-handler@2` (3.x needs Next 16), `typescript@~6.0`
  (typescript-eslint supports < 6.1), `eslint@9`. Dependabot ignores these; upgrade together with a Next 16 decision.
- Redis cache handler (`cache-handler.mjs`) is used only in staging/production builds and falls back to memory
  when Redis is unavailable (3 s connect limit) — the site keeps serving.
