# A&N LPMS — Security Checklist & Log

> Legal systems handle confidential client data.
> Every item here must be reviewed before go-live.

---

## Security Levels

| Level | Meaning |
|-------|---------|
| 🔴 Critical | Must be fixed before any real user touches the system |
| 🟠 High | Must be fixed before go-live |
| 🟡 Medium | Fix within first month of go-live |
| 🟢 Low | Nice to have, schedule when possible |

---

## Pre-Launch Checklist

### Authentication & Access
- [ ] 🔴 Switch from cookie dev auth to Microsoft SSO (Entra ID) before go-live
- [ ] 🔴 All routes protected by middleware — unauthenticated users redirected to login
- [ ] 🔴 Role-based permissions enforced on BOTH client (hide UI) and server (API 403)
- [ ] 🔴 No hardcoded credentials anywhere in codebase
- [ ] 🟠 Session timeout configured (auto logout after inactivity)
- [ ] 🟠 GitHub repo set to private before go-live

### Data Protection
- [ ] 🔴 `.env` file never committed to GitHub (check `.gitignore`)
- [ ] 🔴 `DATABASE_URL` and secrets only in environment variables, never in code
- [ ] 🟠 PostgreSQL database not publicly accessible — only App Service can connect
- [ ] 🟠 All API inputs validated and sanitized (no raw user input to DB)
- [ ] 🟡 Database backups enabled on Azure / Render

### Audit & Monitoring
- [ ] 🟠 Audit Log capturing all mutating actions (create, update, delete)
- [ ] 🟠 Audit Log is append-only — no delete/edit of log entries
- [ ] 🟡 Failed login attempts logged
- [ ] 🟡 Azure monitoring / alerts configured post-launch

### Conflict of Interest
- [ ] 🟠 Conflict Check module operational before real client data entered
- [ ] 🟠 Conflict check runs on new client creation automatically

### Infrastructure
- [ ] 🔴 HTTPS only — no HTTP in production
> **Render Dashboard Override:** `render.yaml` exists in repo but is silently overridden by Render dashboard settings. Build commands and plan are managed in the Render web UI, not the yaml file. The yaml is kept for documentation purposes only.
- [ ] 🟠 NEXTAUTH_SECRET is a strong random string (not default/example value)
- [ ] 🟠 Node.js version pinned (`engines` in package.json)
- [ ] 🟡 Dependency audit run: `npm audit` before go-live
- [ ] 🟡 Rate limiting on API routes (prevent abuse)

---

## Database-Driven Permissions (v0.5.0+)

As of v0.5.0, permissions are stored in the database (Role, Permission, RolePermission tables) and editable from Settings > Permissions.

| Rule | Detail |
|------|--------|
| Modified Dr. Nawaf model | PARTNER: all permissions locked ON. SYSTEM_ADMIN: technical permissions locked, matter permissions editable. Other roles: fully editable. |
| Locked permissions | `isLocked=true` on RolePermission — these rows are rejected with 400 by the matrix PATCH API. Cannot be changed via UI. |
| Audit capture | All permission changes write to AuditLog (category: "permissions") with before/after diff. |
| Glass-break model | NOT implemented in v0.5.0 — deferred to v0.6.0. |
| Legacy sync matrix | `hasPermission(role, permission)` remains for backward compat with 40+ existing callers. Will be removed in v0.6.0 when roleId migration completes. |
| `hasPermissionDb` | New async function for new code. Checks DB RolePermission with scope awareness (ALL / OWN_DEPARTMENT / OWN / PARTIAL). |

---

## Permissions Matrix Decisions

| Decision | Reasoning |
|----------|-----------|
| PARTNER has `manageUsers: true` | Owner override — partners must be able to add/remove staff without going through admin |
| PARTNER has `systemSettings: true` | Owner override — firm-level settings are the partners' responsibility |
| PARTNER has `viewAuditLog: true` | Legal oversight requirement |
| ADMIN has `manageUsers` + `systemSettings` + `viewAuditLog` | Day-to-day operational owner — same powers as partner for these |
| MANAGER `assignToTeam: true`, `assignToAnyone: false` | Managers can delegate within their team, not across the whole firm |
| ~~EMPLOYEE `createClientCase: true`~~ → now `false` | **Reversed 2026-05-03** — UI/UX audit recommendation: case creation is a Partner/Admin/Manager responsibility; Employees are read-only on cases |
| EMPLOYEE `viewAllClients: false` | Employees only see clients they were assigned to or created |

---

## Known Security Decisions

| Date | Decision | Reason |
|------|----------|--------|
| 2025 | Cookie-based auth for local dev | Simplify development, replaced with SSO in prod |
| 2025 | Microsoft Entra ID for production SSO | Already in firm's Microsoft ecosystem |
| 2025 | Permissions enforced client + server | Client-only = bypassable; server-only = bad UX |
| 2026-05-03 | `createClientCase` restricted to PARTNER/ADMIN/MANAGER | Reverses v0.4.4 EMPLOYEE intake decision based on UI/UX audit recommendation — case creation is a senior-role responsibility |
| 2025 | Audit Log on all mutations | Legal requirement — track who changed what |

---

## Sensitive Data Inventory

| Data Type | Where stored | Who can access |
|-----------|-------------|----------------|
| Client personal info | PostgreSQL — Clients table | Partner, Admin, Manager |
| Case details | PostgreSQL — Cases table | Partner, Admin, Manager, assigned Employee |
| Work logs / billing | PostgreSQL — WorkLog table | Partner, Admin, Manager |
| Staff HR data | PostgreSQL — HR tables | Partner, Admin only |
| System audit trail | PostgreSQL — AuditLog table | Partner, Admin only |
| Auth credentials | Microsoft Entra ID (production) | Not stored in our DB |

---

## Incident Log

> If anything goes wrong security-wise, log it here.

| Date | Incident | Action taken | Resolved |
|------|----------|-------------|---------|
| *(none yet)* | | | |

---

## Rules for Claude Code

- Never output or log secrets, tokens, or passwords
- Never disable auth middleware "temporarily"
- Never skip server-side permission checks even if client already hides the UI
- Never commit `.env` or any file containing real credentials
- Flag any code that stores passwords in plain text — always use hashed/Microsoft SSO

### Pilot entry gates (scheduled across v0.7.0–v0.9.0; NOT expanded into this session)
Real users and real client data may enter staging only when **all** of these are true. Write this list verbatim into `ROADMAP.md` and `SECURITY.md`; v0.7.0 delivers only the items marked (v0.7.0).
1. **Individual authentication** — each person logs in with their own credential mapped to exactly one application user; an Employee cannot obtain a Partner session by changing `userId`. The shared-secret picker in this prompt is for the seed-data period only. Delivered in **v0.8.0** as per-user passwords (bcrypt, admin-set initial password, forced change at first login, lockout after repeated failures) — the bridge until Entra ID; if Entra tenant access arrives earlier, Entra replaces it. Verified by a test that a valid session for user A cannot act as user B.
2. **Authorization enforced from the DB matrix on every route** — v0.8.0.
3. **System Admin testing exception disabled** — before the pilot, not merely "in production". v0.8.0 ships it default-off with an explicit pilot flag; v0.9.0 removes it unless the firm re-confirms.
4. **Next.js advisory closed** (upgrade) — v0.8.0.
5. **Persistent private storage** for uploads on staging (attached disk) — runbook step in v0.7.0, verified before pilot.
6. **Tested restore** — one full database + file restore rehearsal documented with evidence — runbook step in v0.7.0, executed by Ahmad before pilot.
7. **Builds perform no database mutations. Reference seeding preserves editable settings and existing business records, while enforcing explicitly locked policy** — (v0.7.0).
8. **No forgeable or indefinitely reusable sessions; no public file URLs** — (v0.7.0).


## v0.7.0 controls and open items

- Signed expiring session tokens use Web Crypto HMAC. Middleware verifies signatures/expiry; server handlers reload users and reject inactive/soft-deleted identities. Missing/short signing secrets fail closed.
- Seed-data picker is off by default and requires a shared test secret; Basic auth independently covers staging paths. Shared-secret login is NOT individual pilot authentication.
- File bytes are private; authenticated downloads enforce the same read policy as metadata. Delete authority remains manageFiles. Legacy public URLs are denied even if source files remain. Soft-delete retains bytes for future controlled purge.
- Scoped DB grants deny missing ownership/department context; server-only module prevents Prisma imports into client hooks. Legacy route checks remain scheduled for v0.8.0: see docs/AUTHZ_INVENTORY.md.
- Reference seed preserves editable choices and existing assignments; only explicitly locked Partner/System Admin policy is reasserted. Policy resets require a valid actor and atomically record before/after history. Demo provenance is explicit; protected incoming references prevent cleanup and audited demo users are retained inactive.
- Next.js remains 14.2.15 by explicit scope. The official December 2025 advisory identified 14.2.35 as its 14.x fix; current full audit findings are in docs/dependency-review-2026-09.md. Upgrade/review in v0.8.0 is mandatory before real client data enters an exposed environment.
- Ahmad explicitly accepts v0.7.0 staging auto-deploy while staging contains seed data only. This does not satisfy pilot entry or implementation review.
- System Admin selector exception is DOCUMENTED ONLY in v0.7.0; v0.8.0 default-off; must be disabled before real users/data enter the pilot. App TOTP is dropped; Entra supplies MFA at SSO.
- Part A is user-confirmed. Persistent storage configuration, staging reconciliation, real backup restore evidence and implementation review remain manual gates.

## v0.7.0 runtime settings

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection, supplied privately |
| NEXTAUTH_SECRET | Signing secret, at least 32 UTF-8 bytes |
| DEV_LOGIN_PICKER_ENABLED | Explicit true for seed-data tests only; unset before pilot |
| DEV_LOGIN_SECRET | Shared test secret, never client configuration or stored in browser |
| STAGING_BASIC_AUTH | user:password for the independent staging boundary |
| UPLOAD_DIR | Private persistent storage root; default .uploads is local-only |
| ALLOW_DEMO_SEED | Explicit true for disposable databases only; unset on production/shared staging |
| CONFIRM_POLICY_RESET | Explicit yes for intentional admin reset; unset normally |
| POLICY_RESET_ACTOR | Active non-deleted Partner/System Admin user id for audited reset |
| NEXT_PUBLIC_APP_ENV | Presentation label only, never authentication |

Build: npm ci && npm run build. Reference seed: npm run db:seed:reference. Release after baselining: npm run release. Paid Render pre-deploy availability and mounted disk must be verified by Ahmad; dashboard command changes are manual. See docs/MIGRATION_BASELINE.md.

## v0.8.0 authoritative six-role reference matrix

Cells: OFF or scope; ! means locked. Existing editable rows remain create-only; inspect actual staging choices separately. No legacy ADMIN policy is inherited.

| Key | PARTNER | SYSTEM_ADMIN | DEPARTMENT_MANAGER | EMPLOYEE | ADMIN_STAFF | ACCOUNTANT |
|---|---|---|---|---|---|---|
| createMatter | ALL ! | OFF ! | OWN_DEPARTMENT | ALL | OFF | OFF |
| approveMatter | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| activateMatter | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| editApprovedMatter | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| deleteMatter | ALL ! | OFF ! | OFF | OFF | OFF | OFF |
| assignTeamMembers | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| viewFinancialReports | ALL ! | OFF ! | OFF | OFF | OFF | ALL |
| generateInvoices | ALL ! | OFF ! | OFF | OFF | OFF | ALL |
| manageBilling | ALL ! | OFF ! | OFF | OFF | OFF | ALL |
| managePermissions | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| manageUsers | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| systemSettings | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| addTimeEntry | ALL ! | OFF ! | ALL | ALL | OWN | ALL |
| viewOwnTimeEntries | ALL ! | OFF ! | ALL | ALL | ALL | ALL |
| viewOthersTimeEntries | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | ALL |
| editOwnTimeEntries | ALL ! | OFF ! | ALL | ALL | ALL | ALL |
| editOthersTimeEntries | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| approveTimeEntries | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| rejectTimeEntries | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| lockBilledEntries | ALL ! | OFF ! | OFF | OFF | OFF | ALL |
| viewBillingRates | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | ALL |
| modifyBillingRates | ALL ! | OFF ! | OFF | OFF | OFF | ALL |
| viewMatterContent | ALL ! | OFF ! | OWN_DEPARTMENT | OWN | OFF | OFF |
| viewClientConfidential | ALL ! | OFF ! | OFF | OFF | OFF | OFF |
| viewAuditLog | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| editPermissions | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| viewOwnReports | ALL ! | OFF ! | OWN | OWN | OFF | OWN |
| viewDepartmentReports | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF ! |
| viewAllReports | ALL ! | OFF ! | OFF | OFF | OFF | OFF ! |
| viewClients | ALL ! | OFF ! | OWN_DEPARTMENT | OWN | ALL | OFF |
| manageClients | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| viewCases | ALL ! | OFF ! | OWN_DEPARTMENT | OWN | ALL | OFF |
| manageCases | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| viewTasks | ALL ! | OWN ! | OWN_DEPARTMENT | OWN | ALL | OWN |
| createTasks | ALL ! | ALL ! | ALL | ALL | ALL | ALL |
| editTasks | ALL ! | OWN ! | OWN_DEPARTMENT | OWN | ALL | OWN |
| deleteTasks | ALL ! | OFF ! | OFF | OFF | ALL | OFF |
| viewFiles | ALL ! | OFF ! | OWN_DEPARTMENT | OWN | OFF | OFF |
| uploadFiles | ALL ! | OFF ! | OWN_DEPARTMENT | OWN | OFF | OFF |
| deleteFiles | ALL ! | OFF ! | OFF | OFF | OFF | OFF |
| viewNotifications | ALL ! | OWN ! | OWN | OWN | OWN | OWN |
| viewConflictChecks | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| runConflictChecks | ALL ! | OFF ! | OWN_DEPARTMENT | OFF | OFF | OFF |
| viewDashboard | ALL ! | OWN ! | OWN_DEPARTMENT | OWN | OWN | OWN |
| viewDepartments | ALL ! | ALL ! | ALL | ALL | ALL | ALL |
| manageDepartments | ALL ! | OFF ! | OFF | OFF | OFF | OFF |
| viewWorkTypes | ALL ! | ALL ! | ALL | ALL | ALL | ALL |
| manageWorkTypes | ALL ! | ALL ! | OFF | OFF | OFF | OFF |
| viewAssignableUsers | ALL ! | ALL ! | OWN_DEPARTMENT | ALL | ALL | ALL |
| viewPermissions | ALL ! | ALL ! | OFF | OFF | OFF | OFF |

Pilot gates 1–3: implemented locally; real accounts, staging migration/configuration and acceptance remain pending. Gate 4: December-2025 issue patched with 14.2.35, but newer high/critical advisories remain with no published 14.2 fix. The explicit no-15 instruction is retained; pilot entry remains blocked. See docs/dependency-review-2026-09.md and docs/verification/v080-audit.json.

Individual login uses bcrypt cost 12, five-failure/15-minute lockout, 12-hour versioned HMAC sessions, forced password changes, one-time admin passwords, and session revocation on reset/deactivation. Unknown-account failure auditing uses AuthenticationEvent because AuditLog requires a real actor FK; no guessed/synthetic actor and no email/password material are stored. User credential fields are excluded from public DTOs and recursively stripped from nested legacy responses.

Private write destinations are now checked for symlink containment before file creation. System Admin task context is default off, Partner-only audited, and must remain off before real client data. STAGING_BASIC_AUTH remains required as the shared staging boundary.

## v0.9.0 verification — 2026-09-10

Pilot gates 1–3: implemented with local evidence only (65 unit tests, 17 workflow integration groups plus the authentication regression suite, production build, lint and 316-key EN/AR parity). No new staging acceptance is claimed. Gate 4 remains partial: Next 14.2.35 satisfies the requested patch line, but newer advisories require leaving that line. See docs/dependency-review-2026-09.md. Storage, restore rehearsal and visual acceptance remain separate gates.

| Permission | Partner | System Admin | Department Manager | Employee | Admin Staff | Accountant |
|---|---|---|---|---|---|---|
| approveTasks (also reviews changes) | ON locked / ALL | OFF locked | OFF locked | OFF locked | ON locked / ALL | OFF locked |
| createTasks | ON / ALL | ON / ALL | ON / ALL | ON / ALL | ON / ALL | ON / ALL |
| editTasks (propose within scope) | ON / ALL | ON / OWN | ON / OWN_DEPARTMENT | ON / OWN | ON / ALL | ON / OWN |

Approval requires both the DB grant and actual Partner/Admin Staff role membership. Reference seed reasserts the approval invariant for all six roles; the matrix cannot edit locked rows. Direct approver edits are a documented implementation convenience, attributed by approvedBy in audit details. Change JSON is reconstructed from the allow-list before update. Task row locks serialize approval, rejection, revision increments and soft deletion; audit failure rolls back the operation. SYSTEM_ADMIN_TASK_CONTEXT must remain off before real client data.

## v0.10.0 acceptance/QA changes — 2026-11-29

No schema change, no new dependency, no change to the role/permission policy or the approval invariant. Security-relevant changes, each covered by `src/lib/__tests__/v0100-qa-fixes.test.ts` and the v0.8 (16/16) and v0.9 (17/17) HTTP integration suites re-run against this build:

- **Upload durability guard (pilot gate 5, BUG-028).** On Render (`RENDER` set), `POST /api/files` answers 503 `files.storageNotDurable` unless `UPLOAD_STORAGE_DURABLE=true`. Set it only after a persistent disk is mounted at `UPLOAD_DIR`. Local and non-Render environments are unchanged. This stops documents from being accepted into storage that is wiped at the next deploy. It does not close gate 5.
- **Site-access page.** The Basic-auth challenge (401 + `WWW-Authenticate`) is unchanged. Non-API paths now return a static bilingual HTML explanation instead of JSON. It has no scripts, no external resources and escaped text. API paths keep the JSON 401.
- **Login return path.** Middleware redirects unauthenticated page requests to `/login?next=<path>` (and `expired=1` when a cookie was present but invalid). `safeNextPath` accepts only same-origin app paths. It rejects schemes, protocol-relative and backslash paths, control characters, auth pages and `/api/`, so it cannot be used as an open redirect.
- **In-place re-authentication.** A client fetch wrapper only observes same-origin `/api/` 401 responses (it does not alter requests) and opens a password dialog for the *same* account. It accepts the renewed session only when the returned user id matches; otherwise it shows the generic failure. "Sign in as a different user" logs out normally. Lockout, audit and session-version rules are those of `/api/auth/login`.
- **Response sanitiser batching (BUG-039).** Visibility of nested `cases/clients/matters/tasks/workLogs` (lists and single `case/client/matter`) is now checked with one scoped `findMany` per kind instead of one query per row. The predicates (`caseScope/clientScope/matterScope/taskScope/workScope` with the same grants) are unchanged, as are file checks (`canReadFile`), field stripping and the System Admin audit-details rule.
- **Task list client names.** These are added only through `clientScope` for the viewer's own `viewClients` grant, then filtered again by the sanitiser. Roles without client access (System Admin, Accountant) see the case reference only.
- **Task history API** `GET /api/tasks/[id]/history` uses the same visibility as the task (`viewTasks` scope, 404 otherwise). It returns only governed task fields (title, description, due date, assignee, priority, status, case), plus the actor's display name, the time and review/rejection notes — never the stored full-row snapshots.
- **Narrower payloads:** the audit-log API returns user `{id, name, nameAr}` instead of full user rows; the files API returns uploader identity fields and a minimal case/client selection.
- **Destructive actions** (delete task, delete file, reset password, deactivate user) now require confirmation in the UI. Server authorization is unchanged.

Gate status after v0.10.0: gates 1–3 have local evidence plus staging smoke from 2026-09-10. Gate 4 remains partial (dependency advisories). Gate 5 remains open: uploads are paused, not durable. Gate 6 remains open (restore rehearsal). Gates 7–8 are unchanged.


## v0.10.1 — 2026-11-30

No schema, dependency, role-policy or approval-invariant change. Server authorization is unchanged; the items below are UI or contract-preserving:

- **Route permission map** (`src/lib/route-permissions.ts`) decides sidebar visibility and shows a "no permission" message when a page is opened by URL. It is presentation only: every API still enforces its own DB grant and scope, and the map uses the same keys.
- **`GET /api/auth/me?optional=1`** answers 200 `{user: null}` with no session (used by the app shell to avoid console noise). Without the parameter the 401 contract is unchanged and still asserted by the v0.8 harness. It reveals nothing beyond "not signed in".
- **Inline approval** on the Approvals list calls the same `POST /api/tasks/[id]/approve|reject` endpoints (Partner/Admin Staff invariant unchanged; a rejection still requires a note).
- **`GET /api/tasks?from=&to=`** adds an optional due-date window, used by the calendar. Bounds must be valid dates, `to > from`, and the span at most 62 days, otherwise the window is ignored. Task scope predicates and the response sanitiser are unchanged.
- **No runtime request to fonts.googleapis.com** any more (fonts are bundled by `next/font`).
- **v0.7 harness** now proves that the retired picker body `{userId, devSecret}` is refused (401) even with the old shared secret.

Open security-relevant item: **BUG-068** (Accountant time-entry permissions are inconsistent). It is not a data leak (the APIs refuse), but the firm must decide which way to resolve it.

## v0.10.2 — 2026-12-02

No schema or dependency change. Authorization changes, all server-enforced:

- **OWN visibility now includes approved assigned tasks (D9).** `caseScope`/`clientScope` in "view" use (the default) add cases where the user holds a task in TODO, IN_PROGRESS or COMPLETED, and those cases' clients. A task awaiting approval, rejected, cancelled or soft-deleted grants nothing, so an Employee cannot widen another Employee's view by creating a task. Nested data on such a case is still filtered per kind by the response sanitizer (other people's tasks, work logs and files stay hidden), and file downloads still need the case owner/assignee rule in `file-access.ts`.
- **Edit paths never use the task rule.** `PUT /api/clients/[id]` and `PUT /api/cases/[id]` pass "manage"; the case update now looks the record up inside the edit scope first (404 instead of a later update failure). Proven by the v0.8 harness (approved task → view 200, edit 404, record unchanged).
- **Default template (D8):** Employee `manageClients` and `manageCases` on OWN. The reference seed never rewrites an existing unlocked row, so live databases change only when a Partner ticks them.
- **Scope picker** sends only ALL / OWN_DEPARTMENT / OWN (the API already refused anything else); a newly ticked scoped permission starts at OWN, because rows created while off carry `scope = ALL`.
- **Client duplicate check** stays firm-wide but answers only `clients.duplicate`, with no detail of the other record.
- **Input validation on the server:** client name (one of two), email and phone format; case title (one of two), status and priority from fixed lists.

Open: BUG-068 (Accountant time entry), BUG-074 (case-number prefix and year in code).

## v0.10.3 — 2026-12-03

- **403 bodies now include the missing permission** (`{ error: "errors.forbidden", permission: { key, label, labelAr } }`). The label is the same text the Permissions page shows; no record data is included. Scope refusals on records (`clientScope` / `caseScope` 404s) are unchanged, so a refusal still never reveals whether a record exists.
- **Report scope reasons are no longer sent** to the browser; they were internal wording about the permission model.
- **Sign-in stays generic:** the login page shows only the server's key (`auth.failed` / `auth.unavailable`) or the connection message; nothing distinguishes an unknown email from a wrong password.
- `npm run build` now runs `scripts/check-error-codes.ts` first (reads source files only; no network, no secrets).

## v0.11.0 — 2026-12-03

- **Task approvals:** the Partner/Admin Staff role invariant of v0.9.0 is replaced by the permission (D19, approved): approvers are holders of `approveTasks` with scope ALL; only the Partner row is locked, so the firm always keeps an approver. Nobody approves or rejects a task or change request they created (D20).
- **Permission history is append-only:** `PermissionVersion` and `ActionStamp` rows are only ever created by the app; there is no update or delete route. Saves run in a serializable transaction with a version check, so two administrators cannot silently overwrite each other.
- **Save rules enforced on the server:** the actor's own role keeps `editPermissions`; at least one role with active users keeps `editPermissions` and `approveTasks` (ALL).
- **Role-name checks removed** from access decisions. Effects on today's grants: none for the default template, except that Work Types now opens for every `manageWorkTypes` holder (Partner included, not only System Admin). The Departments settings page keeps the settings-area permission (`systemSettings`) because every role holds `viewDepartments`.
- **Named exceptions kept:** System Admin cannot change `SYSTEM_ADMIN_TASK_CONTEXT` (separation of duty, server and page); the System Admin task-context data rule and audit redaction are unchanged.
- **Closing/reopening a case and deleting a work log** now need their own permissions; the migration copies today's values so no one gains access.

### v0.11.0 — client data boundary (2026-12-03)

- Client confidential data and client documents are not stored in this system and nothing connects to the firm's client-data server (checked: no outbound requests, mail service or external SDK in `src/`). Findings: `docs/plans/client-data-boundary-check.md`.
- Document upload is refused unless `DOCUMENTS_ENABLED=true`; **do not set it on Render** without an explicit integration decision. `UPLOAD_STORAGE_DURABLE` alone no longer enables uploads.
- Client routes no longer accept `address` / `notes` (D12). Whether staging rows hold values there is checked once database access exists.
- Staging backups hold user accounts (password hashes) and operational data: kept in git-ignored `docs/backups/` on a local (not cloud-synced) folder, deleted once their purpose is served.
