# Continuous execution — v0.7.0 review → v0.8.0 → v0.9.0 (Codex)

## Standing approvals — run end-to-end without stopping
- No confirmation pauses, no clarifying questions, no "should I continue". Ahmad trusts the model's judgement on any ambiguity: choose the option that best serves the **Product goal** below and record it under "Assumptions" in `LAST_SESSION.md`.
- You may: modify any file; run `npm ci`, tsc, lint, vitest, `next build`; create and apply Prisma migrations **to staging** via `migrate deploy`; run reference seed on staging; use the Render MCP (env vars, deploys, logs) and the Render REST API with `$env:RENDER_API_KEY`; commit and push to `main` (staging auto-deploys — accepted).
- You may NOT: run `migrate reset` or any destructive SQL (DROP TABLE / TRUNCATE / DELETE without WHERE) on staging; delete files; force-push; change the Render plan or disk; write any secret into a tracked file or into chat.
- **Backup before every migration on staging:** `pg_dump -F c` of staging into `docs/backups/pre-<version>-<timestamp>.dump` (gitignored), then run `migrate diff --from-url $env:DATABASE_URL --to-migrations prisma/migrations --shadow-database-url <local disposable DB>` and record the result, then `migrate deploy`. If deploy fails: `migrate resolve --rolled-back`, restore is documented, report, and continue with non-DB work.
- Windows: the path contains `&` — never `npx`; use `node .\node_modules\prisma\build\index.js …`, `codex.cmd`, and package scripts. Read `DATABASE_URL` and `RENDER_API_KEY` from process env only, never from `.env`.
- Local integration environment for every phase: disposable PostgreSQL (Docker `postgres:16` or the local instance used in v0.7.0), `migrate deploy`, reference seed, demo seed with `ALLOW_DEMO_SEED=true` + `SystemFlag DEMO_DATABASE`, temp `UPLOAD_DIR`, test secrets, `next start` on a throwaway port. All HTTP-level tests run there before any push.
- Each version ends with: all checks green, CHANGELOG entry, `package.json` bump, ROADMAP/SECURITY/BUGFIX/LAST_SESSION updated, commit `vX.Y.0 — <plain English>`, push, wait for the Render deploy, run the post-deploy HTTP smoke checks against `https://an-law-firm.onrender.com`, record results. Only then start the next version.
- If a version cannot be completed, finish everything independent, write `STATUS: partial — <reason>` for that version, and still proceed to whatever of the next version does not depend on the missing piece.

## Product goal (governs every choice)
A compact, complete law-firm practice system that the firm runs as a **live pilot for 3–12 months with all its real users** on Render staging, then adopts and moves to Azure with Entra SSO + Outlook (v1.0), then Zoho (v1.1+). v0.8.0 and v0.9.0 together must satisfy pilot gates 1–4 and deliver the firm's Task Management feedback exactly as written in `ENHANCEMENTS.md`. Read `ROADMAP.md` (Product goal + Pilot entry gates), `SECURITY.md`, `docs/AUTHZ_INVENTORY.md`, `docs/implementation-review-v0.7.0.md` if it exists, and the firm's feedback in `ENHANCEMENTS.md` before starting.

---

# Phase A — v0.7.0 implementation review with fixes

Review the landed v0.7.0 + staging-recovery commits against `prompts/v0.7.0-safe-baseline.md`. Write `docs/implementation-review-v0.7.0.md`. Checklist: security claims vs code and tests (Edge-only token module, middleware order and dotted-path matcher, inactive/deleted rejection, single ClientUserDTO, no writes under `public/`, traversal guards, read vs delete policy, `beforeFiles` rewrite, real-file legacy-URL test, `hasPermissionDb` missing-context denial and whether the chosen `PARTIAL` behaviour is a bypass, seed create-only/locked re-assert/demo FK safety/transactional reset); migrations (`0_init` from the original snapshot, additions idempotent, no build-time DB mutation); regressions (looser authz, broken role flows, one-language i18n keys, missing `<bdi>`, hardcoded colours); preserved commit 29bf2e2 (screened? live or dead?); verification honesty; Windows-only changes not required on Linux.
- **Blockers: fix now** (smallest safe change + test), record under "Fixed during review". Should-fix → carry into Phase B. Verdict line: `APPROVED | APPROVED WITH FOLLOW-UPS | BLOCKED-THEN-FIXED`.
- Commit `fix: v0.7.0 implementation review corrections`, push, confirm deploy.

---

# Phase B — `v0.8.0 — Individual logins, DB-enforced authorization, Next.js upgrade`

## B1. Next.js advisory
Upgrade `next` to the latest 14.2.x patch that closes the December-2025 App Router advisory (check `npm view next versions` and the advisory; do not jump to 15). `npm ci`, full checks, fix any breakage. Record in `docs/dependency-review-2026-09.md`.

## B2. Individual authentication (pilot gate 1) — the bridge until Entra
Schema (migration `v080_auth`): `User.passwordHash String?`, `User.mustChangePassword Boolean @default(true)`, `User.failedLoginCount Int @default(0)`, `User.lockedUntil DateTime?`, `User.lastLoginAt DateTime?`, `User.passwordChangedAt DateTime?`.
- Login = **email + password** (`bcryptjs`, cost 12). Lockout: 5 failures → 15 minutes; generic error message for wrong email or password; audit `LOGIN_FAILED` / `LOGIN_LOCKED` / `LOGIN_SUCCESS` (no password material). Session token unchanged (Edge Web-Crypto module from v0.7.0), 12h, plus a `sessionVersion Int @default(0)` on `User` embedded in the token so "log out everywhere"/deactivation invalidates existing sessions immediately.
- Forced first-login password change page (bilingual) when `mustChangePassword`; minimum 12 chars, not equal to email, reject the 100 most common passwords (small embedded list).
- Settings > Users (Partner and System Admin only): create user with email, names, role, department; set an initial temporary password (shown once; never stored in plain text; audit `USER_PASSWORD_SET`); reset password; deactivate (bumps `sessionVersion`).
- **Remove the dev picker from production paths.** Keep it only when `NODE_ENV !== "production"` **and** `DEV_LOGIN_PICKER_ENABLED=true`; on Render it must not render or respond. Delete the user-list endpoint from the production bundle path (404).
- Basic-auth staging boundary stays; keep `STAGING_BASIC_AUTH` documented.
- Migration of existing users: all existing users get `passwordHash = null`, `mustChangePassword = true`; a user with null hash cannot log in until an admin sets a password. **Seed the two Partners' accounts with temporary passwords only in the local/demo seed**, never on staging. Ahmad sets real passwords via Settings > Users.
- Tests: wrong password, lockout after 5, locked account, inactive/deleted, must-change redirect, weak password rejected, `sessionVersion` bump invalidates token, user A's token cannot act as user B, no password hash in any API response.

## B3. DB-enforced authorization everywhere (pilot gate 2)
- `src/lib/permissions.server.ts` (from v0.7.0) becomes the only server authority. Add `getPermissionSnapshot(userId)` → `{ roleName, keys: Record<key, {granted, scope}> }` cached per request. `requirePermission(user, key, ctx?)` returns a 403 `NextResponse` on denial; scoped keys require context and deny without it.
- Client: `/api/auth/me` and the login response include the snapshot; `useAuth()` exposes `can(key)`; the legacy `usePermissions()` and the hardcoded 4-role matrix in `permissions.ts` are **deleted**. Snapshot refresh: after any matrix save, the client re-fetches `/api/auth/me`; server always evaluates from the DB.
- **Explicit six-role policy** written into the seed as the reference matrix (this is the policy the firm approved — Partner all ON locked; System Admin technical ON locked / legal-financial OFF locked; Department Manager, Employee, Admin Staff, Accountant defined key by key with scopes ALL / OWN_DEPARTMENT / OWN). Do not derive any role from the legacy `ADMIN` grants. Write the resulting matrix as a table in `SECURITY.md`.
- Migrate **every** route in `docs/AUTHZ_INVENTORY.md` to `requirePermission`; delete every `user.role ===` comparison and every `hasPermission(role, …)` call. Add missing keys with EN/AR descriptions where a route has no key (e.g. `viewClients`, `manageClients`, `viewCases`, `manageCases`, `viewTasks`, `createTasks`, `editTasks`, `deleteTasks`, `viewFiles`, `uploadFiles`, `deleteFiles`, `viewNotifications`, `viewConflictChecks`, `runConflictChecks`). Nested responses (client inside case inside task) must respect the caller's visibility — strip or 404, never leak.
- Task visibility scope: `viewTasks` scope ALL → all; OWN_DEPARTMENT → tasks whose assignee or case belongs to the caller's department; OWN → assigned to or created by the caller.
- **System Admin testing exception**: `SystemFlag{key:"SYSTEM_ADMIN_TASK_CONTEXT", value:"on|off"}`, default **off**, editable only by a Partner in Settings > Permissions with an audit row. When on, System Admin may see case/client titles in task selectors only; descriptions and file contents stay hidden. Documented as "must be off before real client data".
- Remove the legacy `User.role` string from all reads (keep the column one more version, mark deprecated).
- Tests: for each of the six roles × each route group, allowed and denied cases; scope tests; nested-leak test; snapshot refresh after matrix change; Partner lock cannot be turned off; System Admin denied legal content with flag off, limited access with flag on.
- Update `docs/AUTHZ_INVENTORY.md` to show every route now on DB keys.

## B4. Housekeeping
Delete `ENHANCEMENTS.md` i18n item only if you verified key parity with a script (add `scripts/check-i18n-parity.ts` to `npm run lint`); otherwise re-schedule with evidence. Update CLAUDE.md, SECURITY.md (gates 1–4 status), ROADMAP.md, CHANGELOG.md, `package.json` → 0.8.0. Post-deploy smoke: email+password login works for a seeded demo user on local; on staging, login page shows email+password (no picker), wrong password → 401, `/api/tasks` no cookie → 401, `/uploads/x.pdf` → 404. Then tell Ahmad in `LAST_SESSION.md` exactly how to create the real user accounts and set their temporary passwords.

---

# Phase C — `v0.9.0 — Task approval workflow and change requests`

Implements the firm's feedback in `ENHANCEMENTS.md` **exactly**, with the design corrections from the reviews. Build on B3's authorization; nothing here may use the legacy matrix.

## C1. Schema (migration `v090_task_approvals`, all additive/nullable on `Task`)
- `Task`: `status` values `PENDING_APPROVAL | TODO | IN_PROGRESS | COMPLETED | REJECTED` (+ legacy `CANCELLED` read-only, never settable); default `PENDING_APPROVAL`; `revision Int @default(1)`; `approvedById?`, `approvedAt?`; `rejectedById?`, `rejectedAt?`, `rejectionNote?` (separate from approver fields); `deletedAt?`; `submittedById` = creator (existing `createdById`). Existing rows keep their current status with no fabricated approver identities or dates.
- `TaskChangeRequest`: `id`, `taskId` (**no cascade delete**; `onDelete: Restrict`), `requestedById`, `baseRevision Int`, `status` `PENDING | APPROVED | REJECTED | WITHDRAWN`, `payloadVersion Int @default(1)`, `previousValues Json`, `newValues Json`, `reviewedById?`, `reviewedAt?`, `reviewNote?`, `createdAt`. **Partial unique index** `(taskId) WHERE status = 'PENDING'` — one pending request per task, enforced by the database. Indexes on `(taskId, status)`, `(status, createdAt)`, `(requestedById)`.
- Governed fields: `title`, `titleAr`, `description`, `descriptionAr`, `dueDate` (date **and time**, stored UTC, displayed Riyadh), `assignedToId`, `priority`, `status`, `caseId`. Everything else is not editable after creation.

## C2. Permissions
- Keys `approveTasks` and `reviewTaskChanges` (or a single `approveTasks` used for both — your call, record it). **Invariant:** granted and **locked ON** for PARTNER and ADMIN_STAFF; **locked OFF** for SYSTEM_ADMIN, DEPARTMENT_MANAGER, EMPLOYEE, ACCOUNTANT. The matrix editor cannot change these; server enforces both the key and the role membership (`roleName ∈ {PARTNER, ADMIN_STAFF}`) so permission administration cannot grant approval indirectly. `createTasks` granted to all six roles; `editTasks` (= may *propose* changes) granted to all six roles.

## C3. Rules
- Create → always `PENDING_APPROVAL` regardless of body; approvers notified (`TASK_PENDING_APPROVAL`).
- Approve: only from `PENDING_APPROVAL` → `TODO`; sets approver fields, `revision += 1`; audit `TASK_APPROVED`; notify creator + assignee.
- Reject: only from `PENDING_APPROVAL` → `REJECTED`, note required; **final** — no resubmit, no further edits; audit `TASK_REJECTED`; notify creator.
- Approver editing a task directly: allowed (recorded as `approvedBy` on the audit row), still validated, `revision += 1`. Distinguish in docs: this is an implementation convenience, not a client requirement.
- Non-approver editing any governed field → `TaskChangeRequest` with `baseRevision = task.revision`; task untouched; audit `TASK_CHANGE_REQUESTED`; approvers notified. Second pending request → 409 (`tasks.changeRequest.alreadyPending`). Requester may **withdraw** while pending → `WITHDRAWN`, audit, retained.
- Review a change request: approvers only; in one transaction: re-load task, **reject if `task.revision !== baseRevision`** (`409 stale`), validate `newValues` against the allow-list (types, enums, lengths, dates, active assignee, caller-visible `caseId`), apply, `revision += 1`, mark request `APPROVED` with reviewer fields, write audit with previous/new; or mark `REJECTED` with note. Never spread stored JSON directly into `update`.
- Status transitions via PATCH/requests: `TODO ↔ IN_PROGRESS`, `IN_PROGRESS → COMPLETED` (sets `completedAt`), `COMPLETED → IN_PROGRESS` (reopen, clears `completedAt`, audit). `PENDING_APPROVAL`, `REJECTED`, `CANCELLED` are never targets of PATCH. Repeated approval cannot reset a completed task.
- Audit rows use the real helper (`details` JSON) and are written inside the same transaction as the change (extend `createAuditLog` to accept a transaction client).
- Soft delete (`deletedAt`): update every task consumer — lists, detail, dashboard counts, calendar, notifications, reports — to exclude deleted tasks; change history is retained.

## C4. API
`POST /api/tasks`; `GET /api/tasks` (scoped; `?status=` for the caller's own scoped list); `GET /api/tasks/approvals` (approvers only: pending tasks + pending change requests, paginated); `POST /api/tasks/[id]/approve`; `POST /api/tasks/[id]/reject`; `PATCH /api/tasks/[id]`; `GET /api/tasks/[id]/change-requests`; `POST /api/tasks/change-requests/[id]/approve|reject|withdraw`; `DELETE /api/tasks/[id]` (soft, `deleteTasks`). All with `force-dynamic`, 401/403/404 semantics as in v0.7.0.

## C5. UI (bilingual, RTL default, CSS variables only, `select-radix.tsx`)
- Add Task dialog: **add** EN + AR description `Textarea` (rows 6, auto-grow to ~12), dialog `max-w-2xl`; date-and-time control with Riyadh display; no status selector; System Admin sees selectors only when the B3 flag is on.
- Task list: badges for the five statuses (+ legacy Cancelled grey); filters; Pending Approval gold outline; Rejected red.
- Task detail: approval block (created by, approved/rejected by, dates, note); Approve/Reject for approvers when pending (Reject opens a note dialog); Edit → for non-approvers the button reads "Submit for approval" with a banner; pending change-request panel with a previous→new diff table (field names localized); approvers see Approve/Reject on it; requester sees Withdraw; edit form disabled while a request is pending.
- **Approvals page** `/approvals` (sidebar item with pending count, approvers only): two tabs — pending tasks, pending change requests — paginated, loading/empty/error states, bilingual.
- i18n: every string under `tasks.*` in both files; validation errors, notifications, diff labels, status labels, empty states, toasts; `<bdi dir="ltr">` around Latin fragments rendered in components (no HTML in translation strings). Run the parity script.

## C6. Tests (Vitest + local PostgreSQL integration)
Six roles × create/approve/reject/PATCH/review; non-approver PATCH creates request and leaves task unchanged; second pending → 409 (DB-enforced, test with two concurrent inserts); stale revision → 409; concurrent approve+reject on the same request → exactly one succeeds; rejected task cannot be edited or resubmitted; completed task cannot be re-approved; System Admin with flag off cannot see case titles in selectors; audit rows present and inside the transaction (rollback test); soft-deleted task absent from every consumer; i18n parity passes.

## C7. Close v0.9.0
CHANGELOG, `package.json` → 0.9.0, ROADMAP (pilot gate review next), SECURITY (gates 1–4 status with evidence links), ENHANCEMENTS (feedback → Done in v0.9.0), `LAST_SESSION.md` with: Assumptions for all three phases, Ahmad's manual actions (create real users + temporary passwords, set `SYSTEM_ADMIN_TASK_CONTEXT` if the firm still wants it, runbook Part B restore rehearsal for gate 6), and the Antigravity checklist (Add Task textareas AR/EN, badges, approvals page both tabs, diff panel RTL/LTR, login email+password, forced password change page). Push, confirm deploy, run post-deploy smoke, and end with:

`STATUS v0.7.0-review: … | v0.8.0: … | v0.9.0: …` (each `done` or `partial — reason`).