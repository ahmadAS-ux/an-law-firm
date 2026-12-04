# Testing — A&N LPMS

## Current Setup

| Tool | Status |
|------|--------|
| Vitest | Configured and running |
| @testing-library/react | Installed |
| @testing-library/jest-dom | Installed |
| Node | Active Vitest environment for server/pure tests |

## Where Tests Live

```
src/lib/__tests__/
  permissions.test.ts       — unit tests for hasPermission(), checkApiPermission()
  api-permissions.test.ts   — unit tests for API-layer permission helpers
```

Tests are collected under `src/lib/__tests__/` and `prisma/seed/__tests__/`.

## Running Tests

```bash
npm test           # watch mode (reruns on file change)
npm run test:run   # single run, no watch — use before committing
npm run test:ui    # browser UI for reviewing results
```

Dev server runs on **http://localhost:3000**.

## Configuration

**`vitest.config.ts`** — at repo root (not extending a vite.config, standalone):
- `environment: "jsdom"`
- `globals: true` — `describe`, `it`, `expect` available without imports
- `setupFiles: ["./vitest.setup.ts"]`
- `@` path alias → `./src`

**`vitest.setup.ts`** — imports `@testing-library/jest-dom` to extend Vitest matchers with DOM assertions.

**Important:** `vitest.config.ts` and `vitest.setup.ts` are excluded from the Next.js TypeScript build (`tsconfig.json`). Do not add them back to tsconfig's `include` list — this was a deliberate fix in v0.5.1.

## What to Test

- Business logic in `src/lib/` (permissions, auth helpers, report utilities)
- Pure functions with complex branching or data transformation

**Do not test** route handlers, page components, or pure UI rendering.

## Writing a Test

```typescript
// src/lib/__tests__/example.test.ts
import { describe, it, expect } from 'vitest'
import { someHelper } from '@/lib/someHelper'

describe('someHelper', () => {
  it('returns X for input Y', () => {
    expect(someHelper('Y')).toBe('X')
  })
})
```

## MSW (Mock Service Worker) — not yet set up

MSW intercepts network-layer calls and is useful for integration tests against Prisma/API routes. Not yet configured. If added, set up a Node-mode server in `src/lib/__tests__/mocks/` and wire the lifecycle into `vitest.setup.ts`.

## Playwright (E2E) — not yet set up

End-to-end tests are not yet configured. When added, use `http://localhost:3000` as the base URL and place tests in an `e2e/` folder at the project root (outside `src/`).

## v0.7.0 verification

The v0.7.0 prompt authorizes HTTP integration coverage in addition to the existing unit-test guidance. Vitest now uses the Node environment for pure/server tests and includes prisma/seed/__tests__. Browser rendering still requires the separate Antigravity review.

On this Windows workspace, use process-local configuration:

```powershell
$env:npm_config_script_shell = Join-Path $PSHOME 'pwsh.exe'
npm ci
npm run db:generate
npm run typecheck
npm run lint
npm run test:run
```

Final results: 52 unit tests, TypeScript and lint passed. Build isolation used an unreachable local DATABASE_URL with auth credentials cleared. The local production harness scripts/test-v070-integration.ts passed 15 grouped database/HTTP checks after fresh migrations and reference seed. It requires a disposable PostgreSQL database at 127.0.0.1:55437 and starts its own localhost app servers. Use a new database for each run: tests deliberately leave protected business fixtures and audit history. Never target shared or remote databases. Evidence is in docs/verification; manual staging and restore steps are in docs/MIGRATION_BASELINE.md.

## v0.9.0 local verification

Run explicit Node Prisma migrate deploy against a fresh disposable PostgreSQL database on 127.0.0.1:55437. scripts/test-v090-integration.ts seeds reference/demo fixtures, starts an isolated production server, and checks six-role decisions, unchanged proposals, concurrency, stale revisions, DB uniqueness, audit rollback, transition validation, soft-delete consumers and report scopes. It must never run against staging. The test's audit-failure trigger exists only in its disposable database and is disabled after the rollback check.

Evidence: 65 Vitest tests; 17 v0.9 HTTP integration groups; 16 v0.8 authentication/authorization groups rerun against v0.9; 316-key parity; lint/typecheck and isolated production build. Browser visual acceptance is a separate checklist in LAST_SESSION.md, not claimed by these API tests.

## v0.10.0 acceptance and QA verification

- Unit: 92 Vitest tests (27 new in src/lib/__tests__/v0100-qa-fixes.test.ts).
- HTTP integration on fresh disposable databases: v0.8 16/16, v0.9 17/17 (docs/verification/v0100-after-v0*-integration.log). The v0.7 harness is obsolete at check 7 (retired picker login, BUG-060).
- Browser: scripts/qa-browser-sweep.cjs (six roles × AR/EN × 1366/390, console/HTTP/overflow/English-in-Arabic/a11y scan; docs/qa/evidence/before|after) and scripts/qa-acceptance-flows.cjs (client requirements 1–6, onboarding, session expiry, notifications, files, Render storage guard, performance; docs/acceptance/evidence). Both refuse non-local URLs; fixture: scripts/qa-local-fixture.ts with QA_PASSWORD from the process environment.

## v0.10.1 verification

102 Vitest tests (10 new in `src/lib/__tests__/v0101-route-permissions.test.ts`: route rules and bidi segmentation). HTTP integration on fresh disposable databases: **v0.7 15/15** (repaired: password login instead of the retired picker; Accountant file list answers 403 since v0.8), v0.8 16/16, v0.9 17/17 (`docs/verification/v0101-v0*-integration.log`). Browser: acceptance flows with v0.10.1 checks, and a module sweep in `docs/qa/evidence/v0101/` (compare with `node scripts/qa-sweep-compare.cjs after v0101`). Use `MSYS_NO_PATHCONV=1` with `QA_ROUTES=/calendar,...` in Git Bash, or the first route is rewritten into a Windows path. Note: do not pipe `pg_ctl start` into another command in Git Bash — the server inherits the pipe and the shell waits forever.

## v0.10.2 verification

126 Vitest tests (24 new in `src/lib/__tests__/v0102-client-feedback.test.ts`: name fallback, error mapping, client input, duplicate check, OWN view/manage scope, default template, scope picker, dates). Typecheck, lint and i18n parity (489 keys) pass. Production build passes. HTTP integration on fresh disposable databases: **v0.7 15/15, v0.8 17/17** (new group: approved task opens the case for viewing, never editing), **v0.9 17/17** (`docs/verification/v0102-v0*-integration.log`). Browser: `.local-test/v0102-phase0-check.cjs` on the QA database with the old permission defaults, replaying the staging steps (Employee blocked → Partner ticks two permissions → Employee adds clients, a case and a work log; scope picker widens and narrows a list) — **22/22** (`docs/verification/v0102-phase0-browser.log`, screenshots in `docs/qa/evidence/v0102/`).

Local build note: run `node node_modules/next/dist/bin/next build`, not `npm run build`. Its `prebuild` runs `npm ci`, which fails in this folder because cmd.exe splits the `&` in "A&N" during a package install script, and then leaves `node_modules` empty. Recovery: `npm ci --include=dev --ignore-scripts`, then `node node_modules/prisma/build/index.js generate`. Start the local Postgres with `-o "-p 55437 -c listen_addresses=127.0.0.1"`; without it, it tries 5432, which the installed Postgres service holds ("Permission denied" on bind).

## v0.10.3 verification — part 1: AN-16 (2026-12-02)

- **Unit:** 131/131 (5 new in `src/lib/__tests__/v0110-error-messages.test.ts`: the coverage check passes, key/status fallbacks, the named-permission refusal in both languages, Arabic shared messages contain no Latin, each shared message has a "what to do" sentence). Typecheck and lint pass.
- **New check:** `scripts/check-error-codes.ts` (603 message references). It runs in `npm run lint` and first in `npm run build`. Proven to fail on a missing key (a route edited to `errors.doesNotExist` exits 1; the file was restored).
- **Build:** run the steps of `npm run build` by hand locally (check → `prisma generate` → `next build`); `npm run build` itself runs the `npm ci` prebuild, which fails on the `&` in this folder path.
- **Integration on fresh local databases:** v0.7 15/15, v0.8 17/17, v0.9 17/17 (`docs/verification/v0110-*-integration.log`). No harness asserted on English error text.
- **Browser:** 13/13 on the local QA database, Arabic, 1366 px (`docs/verification/v0110-an16-browser.log`, screenshots `docs/qa/evidence/v0110/`): empty and wrong sign-in, permission withdrawn while the employee fills the client form (message names «إدارة العملاء», typed values kept), the same refusal from the API in both languages, invalid hours, offline save, department validation and in-page delete confirmation, permissions page. The Employee "Manage clients" grant was restored to its starting state afterwards.
- **Not verified:** staging.

## v0.10.3 verification — part 2: BUG-074 numbering (2026-12-03)

- **Unit:** 136/136 (5 new in `src/lib/__tests__/v0103-record-number.test.ts`: default style, Riyadh year boundary at 21:00 UTC on 31 December, yearly restart and other formats ignored, exact pattern matching, pattern validation).
- **New HTTP harness:** `scripts/test-v0103-numbering.ts` (fresh local database, own production server on port 3331): today's case number, year from the opening date with restart (2031-0001, 2031-0002, 2032-0001), five simultaneous saves (2033-0001…0005, no gaps), stored format `{YYYY}/{NNNN}` and fallback from an invalid one, earlier numbers unchanged and invalid opening date → `errors.invalid`, matter numbers.
- Run it like the others: `DATABASE_URL=postgresql://postgres@127.0.0.1:55437/<fresh db>` after `prisma migrate deploy`, then `node node_modules/tsx/dist/cli.mjs scripts/test-v0103-numbering.ts`.

## v0.11.0 verification (permissions stage A1, 2026-12-03)

- **Unit:** 146/146 (10 new in `src/lib/__tests__/v0110-permissions.test.ts`: registry keys exist and exclude the 11 unchecked permissions; every option has an Arabic and English label and help line; parents come before their sub-options; template defaults for the split keys; save rules; numbering across years). Two older tests changed on purpose for D19 (route rule for Approvals; approval defaults with only the Partner row locked).
- Typecheck, lint, i18n parity (658 keys), error-code check (659 references), production build.
- **Migration:** applied to a fresh database (conservative defaults) and to a copy of the local QA database (split keys copy the old values; `approveTasks` unlocked except Partner).
- **HTTP harnesses on fresh local databases** (`docs/verification/v0110-v0*.log`): v0.7 15/15, v0.8 17/17, v0.9 17/17 (updated for D19/D20: approval by someone else; the old "role invariant survives a forged grant" check now checks approval follows the permission), v0.10.3 numbering 6/6, **new v0.11.0 11/11** (`scripts/test-v0110-permissions.ts`: baseline version, numbered change with reason and snapshot, stale save, locked rows and self-lockout, createClients, closeCases with stamp, self-approval and approver by permission, work-log deletion, firm options without yearly restart, permission-only access and the System Admin exception, complete history).
- **Browser:** 9/9 on the local QA database, Arabic, 1366 px and 390 px (`docs/verification/v0110-permissions-browser.log`, screenshots `docs/qa/evidence/v0110/1*.png`). Found and fixed during the check: switches that are off had an invisible track, and the knob did not move (the `start-*` classes are not generated here); the knob is now placed by flex alignment and measured in both directions (`docs/qa/evidence/v0110/16-switches-on-off-{ar,en}.png`).
- **Not verified:** staging (needs the backup and shadow diff first).

- **Client data boundary (2026-12-03, after the changes):** unit 148/148 (2 new: `documentsEnabled` default off, no document options on the permissions screen); typecheck, lint, parity 660, error-code check 661; production build; HTTP v0.7 15/15 and v0.8 17/17 (both run their servers with `DOCUMENTS_ENABLED=true` so the dormant upload code keeps its security tests), v0.9 17/17, v0.10.3 6/6, v0.11.0 11/11; browser: boundary check 7/7 (`docs/verification/v0110-boundary-browser.log`: no Files link, the Files page explains uploads are off, upload API refuses, help line under work-log notes and both task descriptions in Arabic and English, no files tab for a client without files) and permissions check 9/9.
