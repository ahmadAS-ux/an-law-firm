## Product goal (the "why" — every decision in this prompt serves this)
A&N LPMS must become a **compact, complete law-firm practice system that the firm can run as a live pilot for 3 to 12 months with all of its real users** — the two Partners, System Admin, Department Managers, Employees, Admin Staff and Accountant — managing real clients, cases, matters, tasks, work logs, files and HR reports. After the pilot the firm adopts the product for good and it moves to **Microsoft Azure with Entra ID SSO and Outlook Calendar integration** (v1.0), then Zoho Books (v1.1+).

What "pilot-ready" means for this session and the next two (v0.7.0 → v0.9.0):
- Real people with real data will use staging, so **nothing that leaks data, forges a login, or silently resets settings may remain**. That is why v0.7.0 exists.
- The firm's latest feedback (Task approvals, Partner + Admin Staff only) is a pilot requirement, delivered in v0.9.0 on top of v0.8.0 authorization.
- The pilot runs on Render staging until Azure; the runbook in this prompt is how staging becomes trustworthy enough for that.
- Every user account the firm needs must exist with the correct role by the end of v0.8.0 (seed reference data creates roles now; real user records are created by Ahmad through Settings > Users, never by demo seed).

When a choice in this prompt is ambiguous, pick the option that best serves "real users, real data, 3–12 months, then Microsoft". Ahmad trusts the model's judgement on such choices; record each one under "Assumptions" in `LAST_SESSION.md`.


# A&N LPMS — Roadmap

> **Current Version:** `v0.7.0`
> **Stage:** Phase 1 — Active Development (Staging on Render.com)
> **Next Milestone:** `v1.0.0` = Live on Azure with Microsoft SSO
> **UI Audit Cycle:** v0.4.4 Antigravity audit complete — all 8 confirmed issues fixed in v0.4.5
>
> **v0.5.0 complete** — Schema foundation (departments, roles, permissions, matters, hearings, invoices), DB-driven permissions matrix UI, department management UI, light theme as default, Matters module with approval workflow, decimal billing (0.1h steps), Vitest setup with 20 passing tests.
>
> **v0.6.0–v0.6.2 complete** — Reports module: ReportConfig schema + composite indexes + 3 report permission keys (`viewOwnReports`, `viewDepartmentReports`, `viewAllReports`); Riyadh-tz fixed-offset query library + tagged matter keys + single-query missing-entry fill (v0.6.0). HR Reports stuck in permanent dark mode fixed — CSS variable + Recharts useTheme overhaul (v0.6.2).

---

## Version Naming Rules

| Format | When to use |
|--------|-------------|
| `v0.X.0` | New module or major feature added |
| `v0.X.1` | Bug fix or small tweak |
| `v1.0.0` | Go-live on Azure with real users |
| `v1.X.0` | Post-launch new feature |

**Always use this format when Claude Code asks for a commit/version name:**
`v0.X.0 — [what changed in plain English]`

Examples:
- `v0.3.0 — HR reports module rebuilt`
- `v0.3.1 — fix work log filter bug`
- `v0.4.0 — cases module complete`

---

## Phase 1 — Core Modules (13 Total)

### ✅ Done
- [x] Project setup (Next.js 14, Tailwind, Prisma, shadcn/ui)
- [ ] Pilot authentication — individual credentials required in v0.8.0
- [ ] Pilot authorization — full DB enforcement required in v0.8.0
- [x] Dashboard (basic)
- [x] Clients module
- [x] Cases / Matters module
- [x] Tasks module
- [x] Work Logs module
- [x] Services / Work Types module
- [x] Audit Log module
- [x] Notifications module
- [x] File Management module
- [x] Conflict Check module

### 🔄 In Progress
- [x] HR Reports module — verified complete in v0.4.0 (filters, table, bar chart, export, date fix, bilingual CSV)

### ⏳ Pending
- [ ] Outlook Calendar (Azure phase only — requires Microsoft Graph API)

---

## Phase 2 — After Go-Live

- [ ] Invoicing & Billing module
- [ ] Advanced reporting / analytics
- [ ] Client portal (optional)

---

## ✅ v0.5.0 — Foundation Mega-Session (complete)

| Phase | What shipped |
|-------|-------------|
| Phase 1 | Schema: Department, Role, Permission, RolePermission, Matter, Hearing, BillingRate, Invoice, InvoiceLine, Payment; seed with 6 roles + 26 permissions + Dr. Nawaf permission matrix |
| Phase 2 | DB-driven permissions matrix UI (Settings > Permissions), Department management (Settings > Departments), async `hasPermissionDb`, audit log category field |
| Phase 3 | Light theme as default, theme toggle in header, Matters module + PENDING_APPROVAL→ACTIVE workflow, /api/matters, decimal billing (0.1h), soft-delete on matters |
| Phase 4 | Vitest setup, 20 unit tests (hasPermission, hasPermissionDb, checkApiPermission, requireUser) |

---

## Schema Migrations Required Before Phase 2 — ✅ All complete in v0.5.0

> Migration session target: v0.5.0 (one dedicated session) ← **COMPLETE — see above**
> Estimated time: 2 hours including local testing
> These must land before the Invoicing module can be built.

### 1. Add `Invoice` model
Fields: `id`, `invoiceNumber` (unique), `clientId`, `caseId?`, `issueDate`, `dueDate`, `subtotal` (Float), `vat` (Float), `total` (Float), `currency` (String, default "SAR"), `status` (DRAFT|SENT|PAID|OVERDUE|CANCELLED), `notes`, `notesAr`, `createdById`, `createdAt`, `updatedAt`

### 2. Add `InvoiceLine` model
Fields: `id`, `invoiceId`, `workLogId?` (link to billable work log), `description`, `descriptionAr`, `quantity` (Float), `rate` (Float), `amount` (Float)

### 3. Add `Payment` model
Fields: `id`, `invoiceId`, `amount` (Float), `paidAt` (DateTime), `method` (BANK_TRANSFER|CHECK|CASH|OTHER), `reference`, `notes`

### 4. Add `BillingRate` model
Fields: `id`, `userId?` (rate per lawyer), `workTypeId?` (rate per work type), `hourlyRate` (Float), `currency`, `effectiveFrom`, `effectiveTo?`

### 5. Modify `File` model
Make `caseId` optional, add `clientId?` and `invoiceId?`. Files need to attach to multiple entity types: case files, client KYC docs, invoice PDFs, firm-level templates.

### 6. Add `Hearing` model (required before Phase C Outlook sync)
Fields: `id`, `caseId`, `scheduledAt` (DateTime), `location`, `locationAr`, `hearingType` (String), `outlookEventId?` (String), `notes`, `notesAr`, `createdAt`, `updatedAt`
Reason: cases have multiple hearings; Outlook events sync per-hearing, not per-case.

### 7. Add `@@index` declarations on existing tables
- `AuditLog`: `@@index([userId, createdAt])`
- `WorkLog`: `@@index([userId, date])`, `@@index([caseId])`
- `Notification`: `@@index([userId, isRead])`
- `Case`: `@@index([clientId])`, `@@index([assignedToId, status])`
- `Task`: `@@index([assignedToId, status])`

### 8. Add explicit `onDelete: Restrict` to key relations
- `Case.client` relation
- `Case.assignedTo` relation
- `WorkLog.case` relation
- `WorkLog.client` relation

Reason: Prisma defaults to Restrict, but explicit declaration prevents future accidental cascade deletes that would destroy legal records.

---

## Infrastructure Milestones

| Step | Status |
|------|--------|
| Staging on Render.com | ✅ Live — https://an-law-firm.onrender.com |
| GitHub repo private | ⏳ Before go-live |
| Azure App Service setup | ⏳ Phase 2 |
| Microsoft SSO (Entra ID) | ⏳ Azure phase |
| Outlook Calendar sync | ⏳ Azure phase |
| Production go-live | ⏳ v1.0.0 |

---

## How to Use This File

1. Before starting any session — check what's **In Progress** first
2. After finishing a module — move it from Pending → Done, bump the version
3. Keep this file honest — if something is half-done, say so

## Scheduled milestones

- v0.7.0: safe baseline; ready for implementation review after checks.
- v0.8.0: individual password authentication (or Entra if tenant available), DB authorization on every route, Next.js advisory upgrade, correct real-user accounts, System Admin testing exception default-off.
- v0.9.0: task approvals, Partner/Admin Staff only; rejected tasks final; remove testing exception unless reconfirmed.
- Pilot gate review: all eight gates evidenced, then 3–12 months on Render with real users/data.
- v1.0.0: Azure, Entra SSO/MFA, Outlook/Graph, private Azure Blob downloads through authenticated proxy.
- v1.1+: Zoho Books.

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

## v0.8.0 execution status

Local individual authentication, DB route authorization, default-off testing exception and the requested December-advisory patch are implemented. Staging migration and real-account setup are pending; new security advisories prevent closing pilot gate 4 within the permitted 14.2 series. v0.9.0 task workflow implementation proceeds locally; pilot gate review still requires all eight gates and restore/persistent storage evidence.

## v0.9.0 checkpoint — 2026-09-10

Task workflow implementation is complete locally, with additive migration, locked approver policy, transactional audits, conflict tests, bilingual UI and deleted-task filtering. Next: staging deployment under the mandatory per-version backup procedure, Antigravity visual review, then pilot gate review. v0.8.0 and v0.9.0 remain partial releases until remote verification succeeds; unresolved dependency gate 4 prevents pilot-ready sign-off.

## v0.10.0 — Client acceptance verification, QA/UX audit and fixes (2026-11-29)

The firm's six Task Management requirements were proved again as acceptance criteria. Each was run in a real browser with one test login per role, in Arabic and English, at desktop and 390 px. Results are in `docs/acceptance/task-management-acceptance-2026-11.md`. A full QA/UX audit (`docs/qa/qa-ux-audit-2026-11.md`) found 40 defects: 1 Critical, 15 High, 11 Medium, 13 Low (BUG-028–BUG-067 in `BUGFIX.md`). All Critical/High were fixed or mitigated, plus most Medium and one Low; 15 are scheduled for v0.10.1. No schema change.

Limit: the evidence comes from a local production build behind Basic auth, not from staging. This process had no `DATABASE_URL`/`RENDER_API_KEY`, and the agent may not enter the staging credentials. The staging re-run is listed in LAST_SESSION.md under Ahmad's actions.

### Pilot entry gate status (evidence)

| Gate | Status | Evidence |
|---|---|---|
| 1 Individual authentication | Met locally; staging smoke 2026-09-10 | v0.8 integration 16/16 (`docs/verification/v0100-after-v080-integration.log`), forced first change in `docs/acceptance/evidence/onboarding-*.png` |
| 2 DB authorization on every route | Met locally | v0.8 16/16, v0.9 17/17, R6 six-role matrix in the acceptance report |
| 3 System Admin testing exception off | Met (flag off, seed-reasserted) | v0.9 group 13 |
| 4 Next.js advisory | **Partial** — unchanged since v0.8 | `docs/dependency-review-2026-09.md` |
| 5 Persistent private storage | **Open** — uploads paused on Render until a disk is mounted and `UPLOAD_STORAGE_DURABLE=true` | BUG-028; `docs/acceptance/evidence/files-render-guard-ar.png` |
| 6 Tested restore | **Open** — Ahmad's rehearsal (MIGRATION_BASELINE Part B) | — |
| 7 No build-time DB mutation | Met (unchanged) | v0.7 evidence |
| 8 No forgeable sessions / public file URLs | Met (unchanged) | v0.8 integration; `/uploads/*` 404 |

Next: v0.10.1 for the deferred Medium/Low items (calendar of task due dates, task notes with migration, inline approvals, dashboard error state). Then the pilot gate review once gates 4–6 close.


## v0.10.1 — QA follow-up (2026-11-30)

14 of the 15 items scheduled by the v0.10.0 audit are fixed (CHANGELOG v0.10.1): a task due-date calendar, inline approvals, a shared route-permission map with a "no permission" page, search on Files and Users, the dashboard error state, accessibility, Arabic text and font fixes, and the repaired v0.7 harness. No schema change.

- **BUG-053 (task notes)** moves to **v0.11.0**, the next migration-bearing release. It needs the per-version staging backup and shadow diff, which require `DATABASE_URL` in the executing process.
- **BUG-068 (Accountant time-entry permissions contradict each other)** waits on a firm decision.
- **Pilot gate status is unchanged from v0.10.0:** gate 4 partial; gates 5 and 6 open.

## v0.10.2 — Client feedback, Phase 0 (2026-12-02)

The firm sent 8 points and 4 Employee screenshots; Ahmad's plan (`AN-LawFirm-Fix-Plan.md` v2) was checked against the code first (`docs/plans/AN-fix-plan-code-check.md`). Phase 0 items that need no schema change are done (CHANGELOG v0.10.2): AN-01 Employee adds clients, AN-03 names in the UI language, AN-04 work-log names and confirmation, AN-05 screenshot polish, AN-13 scope per role in Settings › Permissions.

- **On staging, a Partner must tick Employee "إدارة العملاء" and "إدارة القضايا"** in Settings › Permissions (scope "ما أنشأه أو كُلِّف به"). The reference seed never changes a stored choice, so the new default reaches only new databases.
- **v0.11.0 (migration-bearing):** AN-02 client approval (status, `approveClients`, notifications, on/off setting) together with BUG-053 task notes; both need the per-version staging backup and shadow diff.
- **Phase 1, after decision D1 (merge matters and cases):** AN-06 merge, AN-07 client file as hub, AN-08 sidebar 9 → 6, AN-09 work types into Settings, AN-14 user guide.
- **Phase 2/3:** AN-10 Tasks (blocked on the firm's screenshots), AN-11 manual calendar, AN-12 Outlook.
- **Open:** BUG-074 case numbers fixed to `AN-2026-` (year rolls over on 1 January 2027); BUG-068 Accountant time entry; proposed AN-15 firm identity from Settings.
- Pilot gate status unchanged: gate 4 partial; gates 5 and 6 open.

## v0.10.3 — Messages and case numbers (2026-12-03)

AN-16 (every message in the UI language) and BUG-074 (case and matter numbers by year). No migration. See CHANGELOG.

## Next — approved plan (AN-15 mapping table, 2026-12-03)

| Release | Content | Migration |
|---|---|---|
| v0.11.0 = stage A1 — **built and verified locally 2026-12-03, not committed, not deployed** | Permissions registry and new screen, firm options tab, key splits, role-name checks replaced, task approver by permission, no self-approval, permission versions and stamps, user guide `06-admin` | Yes (backup + shadow diff first) |
| v0.12.0 = stage A2 | AN-02 client and case approval with "without approval" switches, task notes (BUG-053) | Yes |

### Superseded: the first v0.11.0 split (2026-12-02)

That split (AN-16, AN-15, BUG-074, AN-14 start, no migration) was replaced by the plan above.

| Item | Status |
|---|---|
| AN-16 Messages in the UI language | **Done** (local verification; not committed) |
| AN-15 Permissions screen and operating options | **Next — mapping table first.** The design (`docs/specs/permissions-screen-design.md` §0) requires a mapping table approved by Ahmad before any change. The design puts numbered permission versions and action stamps (§13.1) in stage A; those need new tables, which conflicts with "no migration in v0.11.0". To be settled in the mapping table. |
| BUG-074 Case and matter numbering format | Pending — **deadline 1 January 2027** |
| AN-14 User guide (text) | Pending |
