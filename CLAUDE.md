## Product goal (the "why" — every decision in this prompt serves this)
A&N LPMS must become a **compact, complete law-firm practice system that the firm can run as a live pilot for 3 to 12 months with all of its real users** — the two Partners, System Admin, Department Managers, Employees, Admin Staff and Accountant — managing real clients, cases, matters, tasks, work logs, files and HR reports. After the pilot the firm adopts the product for good and it moves to **Microsoft Azure with Entra ID SSO and Outlook Calendar integration** (v1.0), then Zoho Books (v1.1+).

What "pilot-ready" means for this session and the next two (v0.7.0 → v0.9.0):
- Real people with real data will use staging, so **nothing that leaks data, forges a login, or silently resets settings may remain**. That is why v0.7.0 exists.
- The firm's latest feedback (Task approvals, Partner + Admin Staff only) is a pilot requirement, delivered in v0.9.0 on top of v0.8.0 authorization.
- The pilot runs on Render staging until Azure; the runbook in this prompt is how staging becomes trustworthy enough for that.
- Every user account the firm needs must exist with the correct role by the end of v0.8.0 (seed reference data creates roles now; real user records are created by Ahmad through Settings > Users, never by demo seed).

When a choice in this prompt is ambiguous, pick the option that best serves "real users, real data, 3–12 months, then Microsoft". Ahmad trusts the model's judgement on such choices; record each one under "Assumptions" in `LAST_SESSION.md`.


# A&N Law Firm — LPMS (Claude Code Context)

## Project location

- Application root: **`an-law-firm/`** inside this `Sand` folder.
- All implementation work targets `an-law-firm/` unless noted.

## Workspace boundary

- Work only under **`C:\Users\Administrator\Documents\CLAUDE\A&N law firm\Sand`**
- Do not read or write paths outside this folder.

---

## 📁 Project Files — Read These First

| File | What it is |
|------|-----------|
| `ROADMAP.md` | Current version, module status, what to build next |
| `BUGFIX.md` | Active bugs — check before starting any work |
| `ENHANCEMENTS.md` | Feedback and improvement requests |
| `UIUX.md` | All design rules, brand colors, component standards |
| `SECURITY.md` | Security checklist and rules — never bypass |

**At the start of every session:** read `ROADMAP.md` and `BUGFIX.md` first.
**After finishing work:** update `ROADMAP.md` status and bump the version.

---

## Version & Commit Rules

**Always use this format for commits and version names:**
`v0.X.0 — what changed in plain English`

Full version naming table: see **ROADMAP.md → Version Naming Rules**.

**Never ask the user what to name the version — use the format above and continue.**

---

## Stack

- **Next.js 14** (App Router, TypeScript, `src/`)
- **Tailwind CSS** + **tailwindcss-rtl**
- **Brand colors:** near-black `#1A1A1A`, heritage-gold `#B8963E`, warm-gray `#3D3D3D`
- **Fonts:** Tajawal (Arabic), DM Sans (English body), Cormorant Garamond (English headings)
- **Default UI direction:** RTL / `lang="ar"`
- **Prisma** + PostgreSQL in every environment
- **shadcn/ui** (Slate, CSS variables)
- **Auth (dev):** HTTP-only cookie `an-auth` — use `getCurrentUser()` / `useAuth()` only
- **Auth (production):** Microsoft SSO / Entra ID
- **Roles (v0.5.0+):** 6 roles: PARTNER, SYSTEM_ADMIN, DEPARTMENT_MANAGER, EMPLOYEE, ADMIN_STAFF, ACCOUNTANT. Legacy 4-role string kept for backward compat — use `roleId` for new code.
- **Permissions (v0.5.0+):** Database-driven via Role/Permission/RolePermission tables. Use `hasPermissionDb()` for new code. Legacy `hasPermission(role, perm)` still works. Settings > Permissions provides UI matrix editor.
- **Default theme:** Light (`#FAFAFA` background). Dark theme available via toggle in header.

---

## Client data boundary (governing rule)
Client (موكّلين) data lives on a separate server with NO integration to this system.
- Never store client confidential data or client documents in this system.
- Never add code that connects to, reads from, or writes to the client-data server.
- Any feature that would bring client data in (document upload, email/attachment import,
  external lookup) is out of scope until an explicit, separate integration decision.
- Notes fields describe work done; they are not for copying client file contents.
If a task seems to need client data, stop and ask.

Source: fix plan v6, "governing principle 2", and `docs/specs/permissions-screen-design.md` principle 14 (added 2026-12-03). Current findings and open decisions: `docs/plans/client-data-boundary-check.md`.

---

## Product Rules

- **Bilingual:** Arabic + English strings in `src/i18n/ar.ts` and `src/i18n/en.ts`
- **BiDi:** English fragments inside Arabic UI MUST be wrapped in `<bdi dir="ltr">`
- **Permissions:** Enforce on BOTH client (hide UI) and server (API returns 403)
  - Use server helpers from `src/lib/permissions.server.ts`; legacy matrix removal is scheduled for v0.8.0
- **Audit:** Mutating actions must create `AuditLog` rows where spec requires it
- **Security:** Never skip auth checks, never log secrets, never commit `.env`

---

## Workflow

1. Read `ROADMAP.md` — confirm what module/task is next
2. Read `BUGFIX.md` — check if any open bugs affect this work
3. Read `UIUX.md` — apply correct brand and component standards
4. Implement in small reviewable steps — match existing patterns
5. After each phase: run `npm run dev`, smoke-test, commit with version name
6. Update `ROADMAP.md` to reflect new status
7. Update ENHANCEMENTS.md — mark any user-reported items as Done
8. Update `CHANGELOG.md` — add an entry for the version just shipped
9. Check SECURITY.md — confirm no permission or auth rules are affected before any Prisma query change
---

## Coding Conventions

- **Imports:** Use `@/` alias (`@/components/...`, `@/lib/...`)
- **Server data:** Route handlers use Prisma from `@/lib/prisma` singleton
- **UI:** shadcn components; RTL-aware layouts (`dir`, `text-start`, logical CSS properties)
- **Forms:** Validate on server; show bilingual errors via i18n keys
- **IDs:** Prisma `cuid()` where schema defines it

**Agent reminders:**
- Tag `prisma/schema.prisma` when adding features that touch data
- Tag `src/lib/permissions.ts` when adding routes or pages that need RBAC
- New strings go in `src/i18n/ar.ts` and `src/i18n/en.ts` — no hardcoded literals in components

---

## Autonomous Execution

- Prefer defaults and continue without asking, unless blocked
- **Never ask for a version name** — generate it using the format above
- Never ask "should I continue?" — continue unless something is broken or missing

---

## Windows Path Note (`A&N` in folder name)

- `npm` / `npx` may break on paths containing `&`
- Use **package.json scripts** — run `npm run dev` from `an-law-firm/` folder
- Never use raw `npx prisma` — use `npm run` equivalents

## Build Sequence (production / Render)

```
prisma generate → next build (build only); npm run release is the separate migration/reference step
```

> ⚠️ `render.yaml` is overridden by the Render dashboard. Any build command change must be made in BOTH `render.yaml` (for docs) AND the Render dashboard (for actual effect). The Render dashboard is the source of truth.

## Pre-Push Verification

Always run before pushing:
1. `npm run build` — must pass with zero TypeScript errors
2. `npm start` — must boot cleanly (test for 5–10 seconds, then CTRL+C)

`npm run dev` hides certain runtime errors (especially Base UI context errors). Only `npm start` catches them.

## Required Environment Variables

```
DATABASE_URL
NODE_ENV
NEXTAUTH_SECRET
NEXTAUTH_URL
NEXT_TELEMETRY_DISABLED=1
NEXT_PUBLIC_APP_ENV     # "staging" or "production" — controls the label in Settings page
                        # Must be set via Render dashboard (NOT in committed files)
                        # Render sets NODE_ENV=production for all builds, so this is the only way to distinguish environments
```

---

## Key Files

| Area | Location |
|------|----------|
| Schema | `prisma/schema.prisma` |
| Seed | `prisma/seed.ts` |
| Auth | `src/lib/auth.ts`, `src/middleware.ts` |
| Permissions | `src/lib/permissions.ts`, `src/lib/api-permissions.ts` |
| i18n | `src/i18n/ar.ts`, `src/i18n/en.ts` |

## End of Session — Always Do This Last

After committing, output a short Session Summary in this format:

---
SESSION SUMMARY — v0.3.1
Date: YYYY-MM-DD
What was done: [plain English, 2-3 lines]
Files changed: [list]
Decisions made: [any new patterns or choices]
Next session should start with: [what's next]
---

After outputting the summary in chat, also write the exact same content to
`LAST_SESSION.md` at the repo root (`an-law-firm/LAST_SESSION.md`),
overwriting the previous file each time.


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

## v0.8.0 operating rules

Use permissions.server.ts as the only server authority. Client useAuth().can(key) reads a request-fresh DB snapshot; legacy matrix/hook files are inert retained stubs. Do not read User.role; only the reference migration backfill filters that deprecated column. SessionUser is a selected server record; ClientUserDTO never includes hashes, counters or sessionVersion. Change passwords via the audited endpoints. Real accounts are created in Settings > Users after an explicitly audited first-Partner bootstrap; reference seed never creates passwords.

Run npm run lint (includes scripts/check-i18n-parity.ts), typecheck, unit tests and the local integration harness before push. No staging migration without the version-specific dump plus shadow diff. Keep the selector flag off before real client data. Next.js is 14.2.35 by scope, with newer unresolved advisories documented; this is not pilot approval.

## v0.9.0 task workflow

Task status defaults to PENDING_APPROVAL. Use src/lib/task-workflow.ts for mutations: row locking, revision control, allow-list validation, transactional audit and notifications. A single approveTasks DB key plus Partner/Admin Staff role invariant governs both approvals and change reviews. Never hard-delete tasks or change requests. Every consumer must exclude Task.deletedAt. All task UI strings use tasks.*; dates are UTC in storage and Riyadh in UI.

## v0.10.0 operating notes

UPLOAD_STORAGE_DURABLE=true must be set on Render only after a persistent disk is mounted at UPLOAD_DIR; until then uploads answer 503 by design (BUG-028, pilot gate 5). QA tooling: scripts/qa-local-fixture.ts (disposable 127.0.0.1:55437 DB only), scripts/qa-browser-sweep.cjs and scripts/qa-acceptance-flows.cjs (local server only; PLAYWRIGHT_CORE_PATH; secrets in ignored .local-test/qa-secrets.local.json). All three harnesses (v0.7, v0.8, v0.9) run green since v0.10.1; the v0.7 one now signs in with a password. Sidebar visibility and the "no permission" page both come from src/lib/route-permissions.ts; add new sections there, using the same key the page's API checks.

## v0.10.2 operating notes

Show any record with two names through `src/lib/local-name.ts` (`localName`, `localTitle`, `caseLabel`): UI language first, other language as fallback. Turn API failures into text with `src/lib/api-error.ts` (`apiErrorText`); return an i18n key as `code` from routes when the message is specific. Client input rules live in `src/lib/client-input.ts` and are used by both the form and the API. `caseScope`/`clientScope` take a third argument: "view" (default) counts approved tasks assigned to the user under OWN; pass "manage" on every edit path. Scope choices in Settings › Permissions are limited to `src/lib/permission-scopes.ts`. Pages with their own search use `useHeaderSearch()` and show their box only below `md`. Do not run `npm run build` locally just to compile: its `prebuild` runs `npm ci` and reinstalls `node_modules`; use `node node_modules/next/dist/bin/next build` after `prisma generate`.

## v0.10.3 operating notes (AN-16; first committed as "v0.11.0 part 1")

API errors return an i18n key as `error` (optionally the same key as `code`), never English text; add the key to both `src/i18n/ar.ts` and `en.ts`. Pages turn failures into text only through `src/lib/api-error.ts` (`apiErrorText(t, status, body, fallbackKey, lang)`, `responseErrorText`, `apiErrorKey` for code that stores keys); a fetch that throws means "errors.network". Forms use `noValidate` and their own checks; no native `confirm()`/`alert()`. `scripts/check-error-codes.ts` enforces this in `npm run lint` and fails `npm run build` on a missing translation. AN-15 follows `docs/specs/permissions-screen-design.md`, starting with the mapping table it requires.

## v0.10.3 operating notes (BUG-074)

Never build a case or matter number by hand: create the record through `createWithNumber(kind, openedAt, create)` in `src/lib/record-number.ts`. The format comes from the firm option (`SystemFlag` `CASE_NUMBER_FORMAT` / `MATTER_NUMBER_FORMAT`, tokens `{YYYY}` and `{N…}`); the year is Riyadh time. The approved plan after v0.10.3 is in `docs/plans/AN-15-mapping-table.md` §5 (v0.11.0 = permissions stage A1, v0.12.0 = approvals stage A2).

## v0.11.0 operating notes (AN-15 stage A1)

Supersedes the v0.9.0 "Partner/Admin Staff role invariant": approvers are holders of `approveTasks` with scope ALL, and nobody approves what they created. Do not decide access by role name; the only named exceptions are listed in SECURITY.md v0.11.0. The permissions screen is drawn from `src/lib/permission-registry.ts`: a new option = a registry line + `permOpt.<key>` and `permOpt.<key>.help` in both dictionaries, and the server must check it before it is listed. Permission saves go through `PATCH /api/permissions/matrix` with `baseVersion`; every confirmed save writes a `PermissionVersion`. Stamp important actions with `stampAction` from `src/lib/permission-versions.ts`. Firm-wide options live in `SystemFlag` behind `/api/firm-options` (`systemSettings`). Migration `20261203000000_v0110_permission_history` must not reach staging before a fresh backup and shadow diff. Client data boundary: document upload needs `DOCUMENTS_ENABLED=true` (never set without an explicit integration decision); client routes take only name, email and phone (D12).
