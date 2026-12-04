# v0.11.0 progress — permissions stage A1 (handoff file)

Source of scope: `docs/plans/AN-15-mapping-table.md` §5 (approved 2026-12-03, D16–D24) and
`docs/specs/permissions-screen-design.md`. Started 2026-12-03. This file is the handoff: a new session reads it
first and resumes at the first unchecked phase.

**Rules for this release:** local databases only (127.0.0.1:55437); no staging database access; nothing committed
or pushed without Ahmad's word; `.env.example` is never staged; build with the steps of `npm run build` run by
hand (never `npm run build`, whose prebuild runs `npm ci`).

## Phases

| # | Phase | Status |
|---|---|---|
| 1 | Migration `v0110_permission_history`: `PermissionVersion` (numbered, append-only), `ActionStamp` (append-only); split keys `createClients`, `createCases`, `closeCases`, `deleteOwnTimeEntries`, `deleteOthersTimeEntries` copied from the keys they split; `approveTasks` unlocked except for Partner | ✅ |
| 2 | Server: split keys enforced; task approver = `approveTasks` with scope ALL (no role names); nobody approves what they created; permission save takes `baseVersion` + reason, writes a version, refuses stale saves and lockout | ✅ |
| 3 | Role-name checks replaced by permissions (C6), except the two data rules kept as named exceptions | ✅ |
| 4 | Registry `src/lib/permission-registry.ts` + labels and help lines in `ar.ts`/`en.ts`; dead keys not shown | ✅ |
| 5 | New screen: role list, section cards, switches, sub-options, sticky save bar, review list, reason, leave warning, version history (read-only) | ✅ |
| 6 | Firm options tab: case/matter number format with preview and yearly restart; System Admin task context moved in | ✅ |
| 7 | Stamps on today's actions: task approve/reject, change-request approve/reject, case close/reopen, work-log delete; readable line on case and task pages | ✅ |
| 8 | User guide `docs/user-guide/06-admin.md` (text, white-label) | ✅ |
| 9 | Tests: unit; new harness `scripts/test-v0110-permissions.ts`; v0.9 harness updated for no self-approval; browser check | ✅ |
| 10 | Docs, version 0.11.0 | ✅ |

## STOP points

- **STOP A — after phase 10:** report to Ahmad; commit/push only on his word.
- **STOP B — before deploying:** the migration must not reach staging until a fresh staging backup and a shadow diff
  have been made (CLAUDE.md v0.8.0 rule; `docs/MIGRATION_BASELINE.md`). Needs Ahmad's database access or Ahmad
  running them. Render applies migrations only through `npm run release` (pre-deploy availability UNKNOWN).

## Log

- 2026-12-03 — file created.
- 2026-12-03 — phases 1–7 built. Migration `20261203000000_v0110_permission_history` tried on a fresh database (conservative defaults) and on a copy of the QA database (values copied, nothing changes). Unit 136/136, typecheck, lint, parity 658, error-code check pass. Exceptions kept by name: System Admin task-context switch (server + page), System Admin task-context data rule (`tasks/context`, `task-input.ts`), System Admin audit redaction (`api-access.ts`). Next: phase 8 (user guide), 9 (tests), 10 (docs).
- 2026-12-03 — phase 8 done (`docs/user-guide/06-admin.md`). Phase 9 in progress: unit 146/146 (10 new in `v0110-permissions.test.ts`); v0.9 harness updated for D19/D20; new harness `scripts/test-v0110-permissions.ts` (11 groups) and browser check `.local-test/v0110-permissions-check.cjs` (9 checks) written but **not yet run**; production build passed. Fresh databases `it8_v070`, `it8_v080`, `it8_v090`, `it8_v0103`, `it8_v0110` exist with migrations applied.
- **RESUME HERE:** (1) run the five suites against `it8_*` (v0.7, v0.8, v0.9 updated, v0.10.3 numbering, v0.11.0 permissions); fix what fails. (2) `migrate deploy` on the local `qa_v0100`, start `.local-test/start-qa-server.cjs 3344`, run the browser check, look at the screenshots. (3) Phase 10: CHANGELOG/ROADMAP/BUGFIX/ENHANCEMENTS/TESTING/SECURITY/CLAUDE.md/LAST_SESSION, version 0.11.0. Then STOP A.

- 2026-12-03 (resumed) — five suites pass (v0.7 15/15, v0.8 17/17, v0.9 17/17 after correcting two expectations to `errors.forbidden`, v0.10.3 6/6, v0.11.0 11/11); migration applied to the local QA database; browser check 9/9 (off-switch track made visible); docs and version 0.11.0 done. **At STOP A:** waiting for Ahmad on commit. Plan v5 asks for a separate branch (not `main`), because a push to `main` deploys staging before the backup.

- 2026-12-03 — committed as `13fc04d` on `release/v0.11.0` and pushed (main untouched). Then fix plan v6 / design v4 (client data boundary): all four recommendations approved and applied (documents off behind `DOCUMENTS_ENABLED`, D12 client fields, help line, September dump deleted); verified (unit 148, five suites, browser 7/7 + 9/9). Committed as `ed66b0c` on `release/v0.11.0` and pushed.

## Decision 2026-12-04 (Ahmad) — STOP B replaced

Staging holds no important data and the site is not launched, so **no staging backup and no rehearsal on a copy** for v0.11.0; the migration was already tried on a fresh database and on a copy of the QA database. This waives, for this release only, the CLAUDE.md v0.8.0 rule "no staging migration without the version-specific dump plus shadow diff". No staging database address is needed.

**How the migration reaches staging:** the Render service was last verified on 2026-09-10 through Render's API with Build `npm run build`, **Pre-Deploy `npm run release`** (`prisma migrate deploy` + reference seed) and auto-deploy from `main`. Merging `release/v0.11.0` into `main` therefore builds, migrates and seeds, then starts v0.11.0. Check that the Pre-Deploy Command is still `npm run release` before merging: without it, v0.11.0 would start without its tables and permissions (adding clients and cases, closing cases, approvals and the permissions page would fail).

**If the migration fails:**
1. Render cancels the deploy and keeps v0.10.3 running (Render docs: a failed pre-deploy command fails the deploy; the last successful deploy keeps serving). The migration only adds, so v0.10.3 keeps working even if it stopped part-way.
2. Read the pre-deploy log of that deploy in Render for the error.
3. Prisma marks the migration as failed and refuses later deploys until it is cleared: run `docs/rollback/v0110-undo.sql` (tried twice on a QA copy; removes only what the migration adds; declares UTF-8 so the Arabic labels survive `psql` on Windows) and then `prisma migrate resolve --rolled-back 20261203000000_v0110_permission_history`, from the Render Shell or with the database address. Fix on the branch and deploy again.

**If the deploy succeeds but v0.11.0 misbehaves:** Render → service → Deploys → previous (v0.10.3) deploy → Rollback; the migrated schema stays and v0.10.3 works on it. Then revert the merge on `main` so the next push does not bring v0.11.0 back.
