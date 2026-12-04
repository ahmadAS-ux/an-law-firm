## v0.7.0 — Safe baseline: seed safety, migrations, auth and upload hardening

Status: ready for implementation review. Verification and manual gates: LAST_SESSION.md.

- Preserve previously untracked report handlers in a separate unverified source commit.
- Split reference/demo/policy seeds. Preserve editable permission choices; protect demo relationships and retain audited users.
- Add original-schema baseline and replay-safe additions for private file storage and demo provenance. Separate builds from DB release commands.
- Signed expiring Edge-compatible sessions, opt-in secret-protected test login, safe client user DTO and inactive/deleted-user rejection.
- Private upload/download path, legacy URL denial, scoped read versus delete, soft deletion and resumable checksummed migration.
- Server-only permission loading with missing-context denial and audited locked-row violations.
- Add unit and PostgreSQL/HTTP verification, operator cutover/restore runbook and explicit pilot gates.

Manual staging reconciliation and visual/implementation reviews remain pending; no release sign-off is claimed.

# Changelog

All notable changes to A&N LPMS.
Format follows [Keep a Changelog](https://keepachangelog.com).

---

## [v0.6.2] — 2026-05-13

### Fixed
- HR Reports page stuck in permanent dark mode: replaced 23+ hardcoded hex colours with CSS-variable Tailwind classes (`bg-card`, `bg-background`, `text-foreground`, `text-muted-foreground`, `bg-muted`) and fixed 6 Recharts inline style props to read theme via `useTheme()` / `isDark` conditional

---

## [v0.6.0] — 2026-05-13

### Added
- Reports module phase 1: `ReportConfig` schema singleton, composite indexes on report-related tables, 3 report permission keys (`viewOwnReports`, `viewDepartmentReports`, `viewAllReports`)
- Reports module phase 2: Riyadh fixed-offset timezone query library, tagged matter keys, single-query strategy for filling missing date entries

---

## [v0.5.1] — 2026-05-09

### Fixed
- Excluded `vitest.config.ts` and `vitest.setup.ts` from Next.js TypeScript build (`tsconfig.json` paths tightened) to prevent tsc errors leaking into the production build

---

## [v0.5.0] — 2026-05-09

### Added
- Schema: `Department`, `Role`, `Permission`, `RolePermission`, `Matter`, `Hearing`, `BillingRate`, `Invoice`, `InvoiceLine`, `Payment` models; seed with 6 roles + 26 permissions + Dr. Nawaf permission matrix
- DB-driven permissions matrix UI (Settings > Permissions)
- Department management UI (Settings > Departments)
- Light theme as default; theme toggle in header; dark theme preserved via `next-themes`
- Matters module with `PENDING_APPROVAL → ACTIVE` approval workflow; `/api/matters`; soft-delete
- Decimal billing: 0.1-hour increments; `BillingRate` model per-lawyer and per-work-type
- Vitest setup with 20 unit tests (`hasPermission`, `hasPermissionDb`, `checkApiPermission`, `requireUser`)

### Changed
- Auth refactored: async `hasPermissionDb()` for database-driven permission checks; legacy `hasPermission()` still works for backward compat
- Roles expanded to 6: `PARTNER`, `SYSTEM_ADMIN`, `DEPARTMENT_MANAGER`, `EMPLOYEE`, `ADMIN_STAFF`, `ACCOUNTANT`

---

## [v0.4.6] — 2026-05-03

### Fixed
- Login picker showing raw CUID instead of user name
- Header search input placeholder polish

---

## [v0.4.5] — 2026-05-03

### Fixed
- Add Case form blocked: Base UI Select shows raw CUID on portal unmount — migrated to Radix Select wrapper (BUG-020)
- Add Task form: Case dropdown shows raw CUID after selection — Radix fix + `textValue` prop (BUG-021)
- Settings version hardcoded as v0.4.2 — updated to v0.4.5 (BUG-022)
- Settings environment label always showed "Production" on staging — added `NEXT_PUBLIC_APP_ENV` env var (BUG-023)
- Employee role could see Add Case button — `createClientCase` set to `false` for `EMPLOYEE` (BUG-024)
- Conflict Check visible to Employee in sidebar — restricted to `PARTNER`, `ADMIN`, `MANAGER` (BUG-025)
- Header search fallback redirected to `/clients` from all non-scoped pages (BUG-026)
- Dashboard "Hours (7d)" label not translated to Arabic — added `dashboard.hours7d` i18n key (BUG-027)

---

## [v0.4.3] — 2026-05-01

### Fixed
- Production crash on every page after v0.4.2 deploy: Base UI error #31 caused by `DropdownMenuLabel` without `DropdownMenuGroup` wrapper in `header.tsx` (BUG-017)

---

## [v0.4.2] — 2026-05-01

### Added
- Settings page: firm info, system info, language toggle, Microsoft 365 placeholder (BUG-012)
- Add Case button + dialog — POSTs to `/api/cases` (BUG-013)
- Add Task button + dialog — POSTs to `/api/tasks` (BUG-014)
- Add Work Type button + dialog — POSTs to `/api/work-types` (BUG-015)

### Fixed
- Global header search no longer always redirects to Clients — scoped to current module (BUG-011)
- Conflict Check clears stale results immediately, shows loading spinner, shows no-results message (BUG-016)

---

## [v0.4.0] — 2026-04-18

### Added
- HR Reports module: date filters, data table, bar chart, CSV export

### Fixed
- HR Reports `to` date filter now includes same-day logs via `setHours(23, 59, 59, 999)` (BUG-008)
- `/api/reports` uses `force-dynamic` to prevent stale prerender caching (BUG-009)
- CSV export headers now respect Arabic UI language (BUG-010)

---

## [v0.3.1] — 2026-04-18

### Fixed
- Cases table missing Date Opened column — `createdAt` added as DD/MM/YYYY (BUG-004)
- Cases table column header alignment fixed with explicit colgroup widths (BUG-005)
- Case number search returned no results on PostgreSQL — fixed with `.toUpperCase()` on contains query (BUG-006)
- Tasks list now shows client name per task — case relation updated to include client (BUG-007)

---

## [v0.1.x] — 2025

### Fixed
- Next.js prerendering DB-hitting API routes — added `export const dynamic = 'force-dynamic'` (BUG-001)
- Render.com ignoring `render.yaml` — dashboard overrides yaml; documented as source of truth (BUG-002)
- Missing `prisma db push` in build sequence — added to deployment script (BUG-003)

### v0.7.0 implementation review

Undefined PARTIAL grants now fail closed. Review and subsequent verification: docs/implementation-review-v0.7.0.md. Staging confirmation remains partial pending authenticated access.

## v0.8.0 — Individual logins, DB-enforced authorization, Next.js upgrade

Status: local implementation; staging and current advisory closure partial. Added individual bcrypt logins, lockout, versioned sessions, password-change flow, audited admin account/password management, explicit six-role DB policy, scoped resource access, nested response filtering and default-off Partner-controlled selector exception. Next.js upgraded to 14.2.35; newer advisories remain outside the permitted release line. Key-parity script is part of lint. See LAST_SESSION.md for evidence and remaining gates.

## v0.9.0 — Task approval workflow and change requests (2026-09-10)

New tasks await Partner/Admin Staff approval. All six roles can create tasks and propose governed-field changes within their DB scope. Proposals preserve approved values until reviewed; revision checks and row locks serialize decisions, and a partial unique database index permits one pending proposal per task. Rejection is final; withdrawal retains history. All mutations and audits share a transaction. Tasks are soft-deleted and excluded from task, dashboard, notification and report consumers.

Bilingual task forms include large EN/AR descriptions and Riyadh date/time controls; task detail shows approval identities, dates, notes and previous/new values. Added a paginated two-tab approvals page and sidebar count. Existing task statuses/approval facts are preserved by the additive migration. Local verification passed; staging deployment is blocked by missing process credentials and mandatory backup prerequisites.

## v0.10.0 — Client acceptance verification, QA/UX audit and fixes (2026-11-29)

The firm's six Task Management requirements were re-proved as acceptance criteria in a real browser: six roles, Arabic and English, desktop and 390 px. Report: `docs/acceptance/task-management-acceptance-2026-11.md`. A full QA/UX audit found 40 defects (BUG-028–BUG-067): 1 Critical mitigated, 24 fixed, 15 scheduled for v0.10.1. No schema change and no new dependency.

### Fixed
- **Files (BUG-028, BUG-032):** upload, list, download and delete UI with confirmation and bilingual errors. On Render, uploads are paused with a clear message until a persistent disk is confirmed (`UPLOAD_STORAGE_DURABLE=true`), so documents are no longer lost silently at a redeploy.
- **First contact and sign-in (BUG-029, 044, 045):** bilingual page explaining the two-step sign-in when the site credential is missing; login page with firm name, logo, language switch, forgot-password guidance and lockout hint; forced password change with a confirmation field and sign-out.
- **Session expiry (BUG-035):** in-place sign-in dialog that keeps typed text; expired navigation returns to the same page after sign-in, with a message.
- **Tasks (BUG-033, 036, 040, 041, 051):** description and title fall back to the other language; full task history (who, when, previous → new values, notes) on the task page; list shows responsible person, due date, priority, case and permitted client name, with search; Arabic-only titles accepted; back link and change-request dates.
- **Confirmation for destructive actions (BUG-034):** delete task, reset password, deactivate user; reactivation added.
- **Navigation and permissions (BUG-031, 043, 047):** sidebar shows only modules the role can open; Cases uses the assignable-users list; correct page titles on sub-pages.
- **Arabic completeness (BUG-037):** remaining English-only labels, raw codes and missing keys translated (430-key parity).
- **HR Reports (BUG-038):** employee filter, role column and CSV role restored.
- **Performance (BUG-039):** the 200-task list no longer issues ~300 authorization queries (same predicates, one query per kind).
- **Notifications (BUG-046):** name the task, show date, mark read on click, Arabic "mark all read", bell refreshes.
- **User administration (BUG-042):** specific error messages; the temporary password is shown with the user's email and handover guidance.
- **Accessibility and branding (BUG-030, 048, 049, 050, 062):** logo works behind Basic auth; WCAG AA gold text in the light theme; accessible names for icon buttons and permission checkboxes; audit log with names, Riyadh time and paging; single main landmark.

### Verification
92 unit tests (27 new), v0.8 16/16 and v0.9 17/17 HTTP integration groups on fresh databases, lint, typecheck and production build. Browser sweeps before and after, plus acceptance scenarios: `docs/qa/evidence/`, `docs/acceptance/evidence/`. Staging was not browsed with credentials in this run (see LAST_SESSION.md).

## v0.10.1 — QA follow-up: calendar, inline approvals, permission pages and polish (2026-11-30)

Fixes 14 of the 15 items scheduled by the v0.10.0 audit. No schema change and no new dependency. Task notes (BUG-053) move to v0.11.0 because they need a migration. BUG-068 (Accountant time-entry permissions) awaits the firm's decision.

### Fixed
- **Calendar (BUG-052):** month view of task due dates in Riyadh time (Gregorian, weeks start on Sunday), with an agenda list on phones. Outlook sync remains v1.0.
- **Approvals (BUG-059):** approve or reject (with a reason) pending tasks directly from the list, which also shows who submitted each task, when, the responsible person and the due date.
- **Permissions in the UI (BUG-065, BUG-066):** one shared route-permission map drives the sidebar and a bilingual "no permission" message for pages opened by URL. The dashboard work-log shortcut is shown only to roles that log time.
- **Search (BUG-061):** search boxes on Files and Users; the header search also filters a page that is already open.
- **Dashboard (BUG-054):** a clear error message instead of endless loading placeholders.
- **Tables and badges (BUG-063, BUG-064):** fixed column widths for previous/new values; the notification count reads "9+" in Arabic.
- **Accessibility and Arabic text (BUG-056, BUG-057, BUG-067):** one `h1` per page; localized, direction-aware dialog close button; Latin fragments (CSV, PDF, Microsoft 365, UTC+3) isolated inside Arabic text; the Matters search placeholder fixed; the Settings firm-name labels corrected.
- **No external font request (BUG-058):** Tajawal and DM Sans come only from the bundled `next/font` files.
- **Login page console error (BUG-055):** the app shell asks `/api/auth/me?optional=1`, which answers 200 `{user: null}` when signed out. The plain call keeps its 401 contract.
- **v0.7 integration harness (BUG-060):** moved from the retired shared-secret picker to password login, and runs green again.
- **Arabic text with Latin words:** the shared `BidiStr` helper no longer pulls the trailing space into the left-to-right run (the Outlook banner read "Outlookستتوفر") and keeps "UTC+3" in one piece.
- **Calendar speed:** `GET /api/tasks?from=&to=` (validated ISO dates, at most 62 days, same scope) loads only the visible six weeks. Task links no longer prefetch, so a month with 100+ tasks no longer fires 100+ background page requests. Desktop calendar load went from 3.6–8.4 s to 1.5–2.5 s locally.

## v0.10.2 — Client feedback Phase 0: employees add clients, names instead of codes, scope per role (2026-12-02)

First round of the firm's 8-point feedback (plan items AN-01, AN-03, AN-04, AN-05, AN-13; code check in `docs/plans/AN-fix-plan-code-check.md`). No schema change and no new dependency. Client approval (AN-02) moves to v0.11.0 with task notes, because both need a migration.

### Fixed
- **Adding clients (BUG-069, BUG-071):** the duplicate check no longer treats two empty Arabic names as a match, which had blocked every second client saved without one. The Add button shows only to users allowed to add clients, Save locks while sending, and errors read as plain Arabic or English ("ليست لديك صلاحية لهذا الإجراء") instead of the server's "Forbidden".
- **Work logs (BUG-070):** client, case and work-type boxes show names at full width (they showed a record id), a line above Save says where the hours will be logged, and the success message names the client and case. The day is also written in the UI language under the date field.
- **Names in the UI language (BUG-072):** one shared rule picks the Arabic or English name and falls back to the other, so no cell is blank. Applied to Clients, Cases, client and case pages, Work logs, My logs, Matters, HR reports, Departments and Tasks. Search matches both languages.
- **Client and case pages (BUG-073):** translated labels, statuses and priorities; the client name is visible on the light theme; "Mark as active" shows only to users who may edit cases.

### Changed
- **Default permissions (D8):** the template for new databases lets Employees add and edit their own clients and cases. Existing databases keep their stored policy (Settings › Permissions).
- **Visibility scope (AN-13):** Settings › Permissions has a scope choice (all records / own department / own records) under each client, case, task and file permission; a newly ticked row starts at "own records". "Own" now includes cases and clients where the user holds an approved task (viewing only; editing still needs the user to own or be assigned the record).
- **Forms:** client and case forms accept an Arabic name or title, an English one, or both; email and phone are checked in the browser and on the server; email autofill is off. Case status and priority come from fixed lists on the server.
- **Fewer duplicates:** one search box (the header box drives Clients and Cases on desktop; phones get a page box), one language button (header), and notifications only through the bell.
- **Empty states** on Clients, Cases and My logs.

## v0.10.3 — Messages in the UI language (AN-16) and case numbers by year (BUG-074) (2026-12-03)

AN-16 was committed on 2026-12-02 as "v0.11.0 part 1" (`81c5832`). On 2026-12-03 Ahmad approved the AN-15 mapping table, which moves the permissions screen to v0.11.0 and ships AN-16 with BUG-074 as v0.10.3 (`docs/plans/AN-15-mapping-table.md` §5).

### BUG-074 — case and matter numbers no longer stuck in 2026
- One numbering helper (`src/lib/record-number.ts`) for cases and matters. The year is the opening date's year in Riyadh time (a case opened at 01:00 on 1 January is numbered with the new year); for matters, which have no opening date, the creation moment.
- The count restarts at 0001 each year. Deleted records keep their numbers, so a number is never reused.
- The format is a firm option stored in `SystemFlag` (`CASE_NUMBER_FORMAT`, `MATTER_NUMBER_FORMAT`) with tokens `{YYYY}` and `{NNNN}`. The default is the style used so far (`AN-{YYYY}-{NNNN}`, `MTR-{YYYY}-{NNNN}`); an invalid stored value falls back to it. The firm options tab (v0.11.0) will make it editable. Existing numbers never change.
- Two cases saved at the same moment can no longer collide: the unique index rejects the second and it takes the next free number.
- An invalid opening or closing date on a new case answers 400 `errors.invalid` instead of a server error.

### AN-16 — every message in the UI language

- **One error contract.** Every API error now carries an i18n key as `error` (the key is the code). 98 English strings in 32 route and library files were replaced, including the shared access checks ("Unauthorized" → `errors.sessionExpired`, "Forbidden" → `errors.forbidden`) and report scope reasons, which were internal wording and are no longer sent.
- **Refusals say which permission is missing.** `requirePermission` adds the permission's label in both languages, so the page shows «ليست لديك صلاحية «إدارة العملاء». راجع مدير النظام.» instead of a generic refusal.
- **One page pipeline** (`src/lib/api-error.ts`): `apiErrorKey` / `apiErrorText` / `responseErrorText`. Tasks, Files, Users, Matters, Work Types, Permissions, Departments, sign-in, change password and session renewal now use it; the four older mappings are gone. A request that never reaches the server shows "تعذّر الاتصال بالخادم…" (Tasks used to show the browser's English "Failed to fetch").
- **No browser-made text.** Forms that relied on the browser's own "required" bubbles (sign-in, change password, users, matters, work types, departments) validate themselves (`noValidate`). Department deletion asks inside the page instead of the browser's dialog.
- **A refused save keeps what was typed** (permissions design §13.2 #6): the Permissions page keeps the matrix and unsaved changes on a failed save; Departments keeps the form open.
- **Messages rewritten as "what happened + what to do"** in both languages; 18 new keys, 11 rewritten (507 keys, parity holds).
- **Coverage check** `scripts/check-error-codes.ts`: every `error`/`code` value a route can return, every TaskError code, every literal `t()` key, error-setter key and fallback key must exist in both dictionaries, and no toast may carry raw text. Runs in `npm run lint` **and first in `npm run build`**, so a missing translation fails the deploy.
- Permissions design file saved at `docs/specs/permissions-screen-design.md` for AN-15.

## v0.11.0 — Permissions screen and operating options, stage A1 (AN-15) (2026-12-03)

Built to the approved AN-15 mapping table (`docs/plans/AN-15-mapping-table.md`, D16–D24) and the design in `docs/specs/permissions-screen-design.md`. **Contains a migration** (`20261203000000_v0110_permission_history`): it must not reach staging before a fresh staging backup and a shadow diff.

### For the firm
- **New Settings › Permissions screen:** role list with user counts; one card per section (clients, cases, matters, tasks, work logs, documents, reports, administration); a switch per option with a line saying what "on" and "off" do; sub-options shown only while their parent is on; scope choice where the server applies it; warning badge on risky options; lock icon on locked rows; phone layout with a role dropdown.
- **No surprises on save:** a save bar counts unsaved changes (with Undo); "Save changes" opens a review list (role → option → from / to) with an optional reason; leaving the page with unsaved changes asks first.
- **Numbered permission history:** every confirmed save is a new version (who, when, reason, changes, full snapshot). Versions are append-only; any past version can be opened read-only.
- **Protection on save:** a save made on an older page is refused ("someone else changed the permissions…"); a save that would leave the person saving, or the firm, without permission management, or nobody able to approve tasks, is refused with a plain message.
- **Firm options tab:** case and matter number format (a choice with a live example) and whether the count restarts each year; the System Admin task-details switch moved here.
- **Recorded actions:** task approval/rejection, change-request approval/rejection, closing/reopening a case and deleting a work log are stamped with the person, their role at the time, the permission used and the permission version; case and task pages show a readable line.
- **Separate permissions** (split from bundled ones): add clients, add cases, close and reopen cases, delete own work logs, delete others' work logs. On the live database each copies the old bundled value, so nobody gains or loses anything on deploy (Employees keep closing their cases and deleting their logs, D22). New databases get the design's conservative defaults.
- **Task approvers by permission (D19):** whoever holds "approve tasks" with scope all can approve, whatever the role; only the Partner row stays locked. **Nobody approves or rejects what they created (D20).**
- **Access by permission, not role name (C6):** Approvals, Users, Departments settings, Work Types, HR report filters and the settings tabs now follow permissions. Kept as named exceptions: System Admin cannot change the switch about its own access to task details; the System Admin task-context and audit-redaction data rules.
- User guide page `docs/user-guide/06-admin.md` (Arabic, white-label).

### Technical
- `src/lib/permission-registry.ts` (one list the screen is drawn from; 11 permissions the server never checks are not shown), `src/lib/permission-versions.ts` (versions, snapshot, save rules, stamps), `/api/permissions/versions`, `/api/stamps`, `/api/firm-options`, `src/lib/record-number-format.ts` (pure number patterns, usable on screens).
- Matrix PATCH takes `{ baseVersion, reason, changes }`; a bare array is still accepted (no stale check) for older clients and test harnesses.
- Permission refusals name the option from the registry translations (`permOpt.<key>`), with the database description as fallback.
- Case update accepts only OPEN / ACTIVE / CLOSED (it accepted any text).
- 151 new strings in each language (658 keys).

### Client data boundary (fix plan v6 principle 2, design v4 principle 14; approved 2026-12-03)
- **Document upload is off.** Uploads are refused (`files.disabled`) unless `DOCUMENTS_ENABLED=true` is set on purpose after a separate decision to connect the firm's document store (`src/lib/documents.ts`). Files are gone from the menu, the header search and the permissions screen; the client page shows a files tab only when files were stored before (they stay downloadable); an old link to the Files page explains why.
- **D12:** client routes store only name (Arabic/English), email and phone; `address` and `notes` are no longer accepted (the columns stay; stored values are untouched).
- **Help line** under work-log notes and task descriptions: "Describe the work done. Don't copy content from client files." Same rule in `docs/user-guide/06-admin.md` and in `CLAUDE.md` ("Client data boundary").
- The September staging backup (`pre-v0.8.0-2026-09-10…dump`) was deleted as approved.
