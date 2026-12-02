# A&N LPMS — Bug Tracker

## v0.10.3 — AN-16 messages and BUG-074 numbering — 2026-12-02/03

Found while making every message follow the UI language. All fixed in AN-16 unless marked open.

- **BUG-075 — Tasks showed the browser's English "Failed to fetch" when the connection dropped.** `taskFetch` passed the thrown error text to the page. Now "errors.network".
- **BUG-076 — A failed save on Settings › Permissions replaced the whole matrix with an English line and lost the unsaved changes.** Now the error shows above the confirm step and the matrix stays.
- **BUG-077 — Departments: add, edit and delete ignored failures entirely, and delete used the browser's own dialog.** Now translated errors, the form stays open, and the confirmation is in the page.
- **BUG-078 — Report refusals sent internal wording to the page** ("No viewOwnReports permission", "Cannot view other departments"). Now `errors.forbidden`; the wording stays on the server.
- **BUG-074 — Fixed in v0.10.3.** Case (`AN-2026-`) and matter (`MTR-2026-`) numbers were hard-coded. Now one helper (`src/lib/record-number.ts`): year from the opening date in Riyadh time, yearly restart, format as a firm option (default unchanged), simultaneous saves retried on the unique index. Verified by `scripts/test-v0103-numbering.ts`.
- **BUG-079 — A matter saved without an English title is stored as "Untitled" (English) by the server** (`api/matters/route.ts`). The form now refuses an empty title in both languages, so new matters are not affected; the server default is unchanged. **Open, low.**

## v0.10.2 client feedback, Phase 0 — 2026-12-02

Source: the firm's 8-point feedback and 4 employee screenshots (plan `AN-LawFirm-Fix-Plan.md` v2), checked against the code in `docs/plans/AN-fix-plan-code-check.md`. Items AN-01, AN-03, AN-04, AN-05 and AN-13 are in v0.10.2; AN-02 (client approval) goes to v0.11.0 because it needs a migration.

- **BUG-069 — After one client was saved without an Arabic name, every later client without one was refused as a "possible duplicate".** The form sent an empty Arabic name, the API stored it, and the duplicate check matched `nameAr = ""`. Affected every role that can add clients, Partners included. **Fixed in v0.10.2:** empty names are never compared (`src/lib/client-input.ts`, `duplicateWhere`).
- **BUG-070 — Work Logs showed a record id instead of the client or case name after a choice, in narrow boxes (AN-04).** Work Logs was the last page on the Base UI select, which shows the raw value unless given `items`, and its trigger was `w-fit`. Risk: hours booked to the wrong client. **Fixed in v0.10.2:** Radix select at full width, names in the boxes, a confirmation line ("سيُسجَّل … على: العميل ← القضية") above Save, and a success message naming both.
- **BUG-071 — An Employee clicking Add → Save on Clients got a raw "Forbidden", stacked once per click (AN-01).** The server already reads Settings › Permissions; the default template simply gave Employee no `manageClients`, while the Add button showed for everyone and the raw server word reached the toast. **Fixed in v0.10.2:** Add is shown only with `manageClients`; errors are mapped to plain messages; Save locks while sending; the default template now grants Employee `manageClients` and `manageCases` on their own records (D8). **Staging keeps its stored policy**: a Partner must tick both in Settings › Permissions.
- **BUG-072 — Client names showed in English only in the Arabic UI (AN-03)**: Cases table and "Add case" picker, case page, client page subtitle, My logs (client and work type). Lists that did pick Arabic showed an empty cell when a client had no Arabic name. **Fixed in v0.10.2:** one shared rule (`src/lib/local-name.ts`) with fallback to the other language, used on Clients, Cases, Work logs, My logs, Matters, HR reports, Departments and Tasks.
- **BUG-073 — Client page title was white on the light theme (invisible); client and case pages had English-only labels ("Contact", "Cases", "Work logs", "Set Active", raw statuses), and "Set Active" showed to users who cannot edit cases.** **Fixed in v0.10.2.** The empty "Work logs" placeholder tabs were removed until AN-07 builds them.
- **BUG-074 — Case numbers are hard-coded as `AN-2026-NNNN`.** From 1 January 2027 new cases will still be numbered 2026, and the firm prefix lives in code (white-label). `src/app/api/cases/route.ts` `nextCaseNumber`. **Open — not in Phase 0;** needs a decision on the numbering format before the year changes.

## v0.10.0 client acceptance QA/UX audit — 2026-11-29

Found by Claude Code in the v0.10.0 audit: a scripted browser sweep of six roles × AR/EN × 1366 px/390 px on a local production build behind Basic auth, plus client acceptance scenarios. Full audit: `docs/qa/qa-ux-audit-2026-11.md`. Before/after evidence: `docs/qa/evidence/before|after/`, `docs/acceptance/evidence/`. Staging itself was not browsed with credentials (see audit "Scope and limits"). Status key: **Fixed in v0.10.0** = changed and verified locally; **Mitigated** = no longer silent, but needs Ahmad's action; **Open → v0.10.1** = scheduled.

**v0.10.1 update (2026-11-30):** 14 of the 15 scheduled items are fixed (BUG-052, BUG-054–BUG-061, BUG-063–BUG-067). BUG-053 (task notes) moves to v0.11.0, because it needs a migration and therefore a fresh staging backup. BUG-068 is new: the Accountant role's time-entry permissions contradict each other, and the firm must decide which way to fix it. Evidence: `docs/qa/evidence/v0101/`, `docs/verification/v0101-*.log`.

### 🔴 Critical

- **BUG-028 — Uploaded documents are lost at every Render deploy or restart.** Role: all. Language/viewport: all. Repro: upload a file on staging, then redeploy; the bytes lived in `UPLOAD_DIR=/opt/render/project/src/.uploads` on Render's ephemeral filesystem, with no persistent disk (LAST_SESSION 2026-09-10). Expected: durable private storage (pilot gate 5). **Mitigated in v0.10.0:** on Render, uploads are refused with a clear bilingual message (API 503 `files.storageNotDurable`) until `UPLOAD_STORAGE_DURABLE=true` confirms a mounted disk. Closing it requires Ahmad to attach a Render disk, set `UPLOAD_DIR` to its mount path and set the flag. Gate 5 stays **open**. The survive-a-redeploy test could not be run on staging (no credentials in this process). Evidence: `docs/acceptance/evidence/files-render-guard-ar.png`, test `src/lib/__tests__/v0100-qa-fixes.test.ts`.

### 🟠 High

- **BUG-029 — First contact without the site credential shows a raw English `{"error":"Unauthorized"}`.** Role: none (pre-login). AR/EN, all viewports. Repro: open staging and cancel the browser prompt. **Fixed in v0.10.0:** a bilingual page explains the two-step sign-in. The 401 status and Basic challenge are kept. Evidence: `docs/qa/evidence/before/00-no-site-access.png` → `docs/acceptance/evidence/onboarding-00-site-access.png`.
- **BUG-030 — Firm logo broken on every page.** All roles, AR/EN, 1366/390. Repro: any page behind Basic auth; `/_next/image?url=/logo.png` → 400 and the "AN" text fallback shows (one console error per page). Cause: the image optimiser fetches the logo server-side without the site credential. **Fixed:** the logo is served unoptimised.
- **BUG-031 — Sidebar offers modules the role cannot use (403 / empty pages).** System Admin: Clients, Cases, Matters, Work logs, Files. Accountant: Clients, Cases, Matters, Files. Admin Staff: Matters, Files. AR/EN. Repro: log in as the role and click the link (see `docs/qa/evidence/before/sweep-report.json`). **Fixed:** every link is gated by the same DB permission its API checks.
- **BUG-032 — Files module had no upload UI, no delete, no heading or empty/error states, and English-only API errors.** All roles with file access, AR/EN, 1366/390. **Fixed:** upload (case + file, type/size rules shown), list with case/client/size/uploader/date, download, delete with confirmation, bilingual errors.
- **BUG-033 — Task description appears empty in the other language.** All roles, AR/EN. Repro: create a task with only an Arabic description and view it in English (or the reverse). **Fixed:** the other language is shown with a note; same for titles.
- **BUG-034 — Destructive actions without confirmation.** Partner / Admin Staff (delete task); Partner / System Admin (reset password, deactivate user). AR/EN. **Fixed:** confirmation dialogs; reactivation added.
- **BUG-035 — Session expiry mid-form gave a generic "Unable to complete this action", and expired navigation redirected without a message or return path.** All roles, AR/EN. **Fixed:** an in-place sign-in dialog keeps the typed text; `/login?expired=1&next=…` shows a message and returns to the page (open-redirect-safe). Evidence: `docs/acceptance/evidence/session-expired-*.png`.
- **BUG-036 — Approvers' direct edits (previous → new values) were visible only in the database audit log.** Client requirement 5. **Fixed:** task detail shows a History section built from governed fields of the task's audit rows only.
- **BUG-037 — English-only strings in Arabic mode.** All roles, AR, 1366/390. Notifications "Mark all read"; Clients/Cases/My work logs/Services/Audit log table headers; raw case status and priority codes; English name and raw role code in header, sidebar and dashboard; Permissions `perm.category.*` keys and raw scope codes; HR "roles.undefined" and "all"; Matters "All Statuses". **Fixed** (31 new key pairs; parity 430 keys).
- **BUG-038 — HR Reports employee filter called the retired `/api/auth/users` (404): empty list, blank role column and blank CSV role.** Partner, AR/EN. **Fixed:** uses `/api/users/assignable`; role taken from `roleName`; Radix select.
- **BUG-039 — Tasks list took 3.0–4.9 s with 200 tasks.** All roles, AR/EN, 1366/390. Cause: the response sanitiser ran one visibility query per row (~300 queries). **Fixed:** one scoped query per entity kind with identical predicates (unit tested). After the fix it is under 3 s locally (see audit).
- **BUG-040 — Regression of BUG-007: the tasks list lost client/case/assignee information, and header search on Tasks did nothing.** All roles. **Fixed:** the list shows the responsible person, due date, priority, case number, and the client name only where the viewer's own client scope allows it; there is now a search box and the header `?search=` works.
- **BUG-041 — Arabic users had to fill "Title (English)" (the only required field).** All roles, AR. **Fixed:** Arabic fields come first in Arabic; a title in either language is enough (the server falls back to the Arabic title).
- **BUG-042 — User administration showed "Unable to sign in. Check your credentials." for every error (e.g. duplicate email), and the temporary password did not say which user it was for.** Partner / System Admin, AR/EN. **Fixed:** specific bilingual errors, the password is tied to the user's email, and there is a handover instruction.
- **BUG-043 — Cases page called `/api/users` (manage-users only): 403 and an empty assignee list for Employee, Department Manager, Admin Staff and Accountant.** **Fixed:** uses `/api/users/assignable`.

### 🟡 Medium

- **BUG-044 — Login page had no language switch, firm name or logo, forgot-password guidance or lockout hint.** **Fixed.**
- **BUG-045 — Forced password change had no confirmation field and no way to sign out; errors were unstyled.** **Fixed.**
- **BUG-046 — Notifications did not name the task, had no date, heading or empty state, were never marked read on click, and the bell never refreshed.** **Fixed** (new notifications carry the task title; older rows show their title only).
- **BUG-047 — Header title showed "Dashboard" on Approvals, Settings sub-pages and work-log sub-pages.** **Fixed.**
- **BUG-048 — WCAG AA contrast failures: gold text #B8963E on #FAFAFA is 2.7:1; the pending badge #9A741C is 4.1:1.** **Fixed:** light-theme gold text uses ink #7A5C14 (6.0:1); the dark theme is unchanged.
- **BUG-049 — Icon-only buttons (menu, theme, bell, account), the header search and 199 permission checkboxes had no accessible names.** **Fixed.**
- **BUG-050 — Audit log showed raw user IDs, had no pagination, used English headers and returned full user rows.** **Fixed:** names, Riyadh time, paging, identity-only fields.
- **BUG-051 — No back link from task detail; change requests did not show when they were requested.** **Fixed.**
- **BUG-052 — Calendar is a placeholder banner (no task-due or hearing calendar).** **Fixed in v0.10.1** (Outlook sync remains v1.0).
- **BUG-053 — No notes/comments on tasks (only rejection and review notes).** **Open → v0.11.0** (needs a schema migration, so it ships in a migration release after a fresh staging backup; kept out of v0.10.1 so that release deploys without one).
- **BUG-054 — Dashboard shows skeletons forever if the summary request fails (no error state).** **Fixed in v0.10.1.**

- **BUG-068 — Accountant is granted "add time entry" but has no client/case access, so the work-log form cannot load clients or cases (two 403s) and an Accountant cannot log time.** Role: Accountant, AR/EN. Repro: sign in as Accountant → Work logs. **Open — needs the firm's decision:** either remove time entry from the Accountant role, or give Accountants a read-only client/case list for time entry. Found in the v0.10.0 sweep (`docs/qa/evidence/after/sweep-report.json`).

### 🟢 Low

- **BUG-055 — `/api/auth/me` answers 401 on the login page, so there is a console error on every visit.** The contract is asserted by the v0.8 tests. **Fixed in v0.10.1.**
- **BUG-056 — Every page has two `h1` elements (header title plus page title).** **Fixed in v0.10.1.**
- **BUG-057 — Dialog close button has an English screen-reader label and a physical `right` position in RTL.** **Fixed in v0.10.1.**
- **BUG-058 — `globals.css` imports Google Fonts CSS at runtime on every page, duplicating `next/font`.** **Fixed in v0.10.1.**
- **BUG-059 — Approvals list has no inline approve for pending tasks (approvers must open each task).** **Fixed in v0.10.1.**
- **BUG-060 — `scripts/test-v070-integration.ts` fails at check 7 because it logs in through the retired shared-secret picker.** Superseded by the v0.8 harness. **Fixed in v0.10.1** (test debt; not a product defect).
- **BUG-061 — Header search is still not wired on Files and Users.** **Fixed in v0.10.1.**
- **BUG-062 — Task, approvals, files, notifications and audit pages nested a second `<main>` landmark inside the layout's `<main>`.** **Fixed in v0.10.0** (page roots are now `div`). Other legacy pages were not re-checked for this.
- **BUG-063 — In change-request and history tables, a long previous value (e.g. a 1,500-character description) squeezes the "new value" column to a narrow strip.** Readable but cramped. Evidence: `docs/acceptance/evidence/r5-history-ar.png`. **Fixed in v0.10.1** (fixed column widths).
- **BUG-064 — Notification count badge reads "+9" instead of "9+" in RTL** (bidi reordering of the neutral "+"). Evidence: `docs/acceptance/evidence/files-uploaded-listed-ar.png`. **Fixed in v0.10.1** (wrap in `<bdi dir="ltr">`).
- **BUG-065 — Dashboard "Work logs" shortcut is shown to roles without work-log access (System Admin) and leads to a page that answers 403.** Evidence: `docs/qa/evidence/after/system_admin-ar-1366-dashboard.png`. **Fixed in v0.10.1** (gate it on `viewOwnTimeEntries`, like the sidebar).
- **BUG-066 — A module opened by typing its URL without permission shows an empty or failed page instead of a "no permission" message** (System Admin/Accountant on Clients, Cases, Matters, Work logs, Files; non-admins on Settings › Permissions). No link leads there any more (BUG-031); the API correctly answers 403. Evidence: "remaining 403/404 calls" in `docs/qa/qa-ux-audit-2026-11.md`. **Fixed in v0.10.1.**
- **BUG-067 — Remaining Latin fragments not isolated in Arabic mode:** "تصدير CSV/PDF" (HR), "Microsoft 365 / Azure / Outlook" (Settings), "(UTC+3)" (task dates), the English firm name on Settings, and the Matters search placeholder "search". They render readably but break the `<bdi>` rule. **Fixed in v0.10.1.**

## v0.9.1 staging deployment correction — 2026-09-10

- Found by: Codex, Render deployment `dep-dah91hjncjis73fbsudg`.
- Problem: dashboard `npm run build` reused cached v0.7 dependencies without installing the current lockfile. Build reported Next.js 14.2.15 and failed to resolve `bcryptjs`.
- Fixed in v0.9.1, commit `b509aab`: `prebuild` runs `npm ci --include=dev` while retaining dashboard Build `npm run build` and Pre-Deploy `npm run release`. Second deployment `dep-dah94f3ncjis73fc01eg` is live with Next.js 14.2.35; public and authenticated browser smoke passed.
- Evidence: `docs/verification/staging-v080-v090-dep-dah91hjncjis73fbsudg-logs.json`.
- Local tooling: initial Prisma/Git TLS operations needed the authorized unsandboxed Windows context. The first reference seed exceeded the helper's three-minute timeout; the idempotent `npm run db:seed:reference` retry completed successfully. Clean npm installation passed; Windows PowerShell 5 rejected the existing `&&` build separator, so the equivalent separate generation/build commands completed the isolated production build successfully. Both local build logs are retained. No application fix was needed for these local tooling errors.

> Every bug goes here immediately when found. Nothing gets fixed from memory.

---

## How to Add a Bug

```
### BUG-XXX — [Short title]
- **Found by:** [Who]
- **Date:** YYYY-MM-DD
- **Module:** [e.g. Work Logs]
- **Steps to reproduce:** What to click/do to see the bug
- **Expected:** What should happen
- **Actual:** What happens instead
- **Priority:** Critical / High / Medium / Low
- **Status:** Open / In Progress / Fixed in vX.X.X
```

---

## 🔴 Critical (System broken / data loss risk)

*(None)*

---

## 🟠 High (Feature not working)

*(None)*

---

## 🟡 Medium (Works but wrong)

*(None)*

---

## 🟢 Low (Visual / minor)

*(None)*

---

## ✅ Fixed Bugs (v0.4.5)

### BUG-020 — Add Case form blocked by Base UI Select binding
- **Found by:** v0.4.4 UI/UX staging audit (Antigravity) + Claude Code investigation
- **Date:** 2026-05-03
- **Module:** Cases / Add Case dialog
- **Steps to reproduce:** Open Add Case dialog → select a client → trigger shows raw CUID → form validation fails → no POST sent
- **Expected:** Client name shown in trigger after selection; form submits successfully
- **Actual:** Base UI `SelectPrimitive.Value` falls back to rendering the raw `value` (CUID) when portal unmounts on popup close; client-side `!form.clientId` validation sees empty display and blocks submission
- **Root cause:** `@base-ui/react/select` does not cache item text when portal unmounts; affects all dialogs using the Base UI Select wrapper
- **Fix:** Created `src/components/ui/select-radix.tsx` using `@radix-ui/react-select` (Radix preserves item text internally); updated Add Case dialog to use new component
- **Priority:** Critical
- **Status:** Fixed in v0.4.5

### BUG-021 — Add Task form: Case dropdown shows raw CUID after selection
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Tasks / Add Task dialog
- **Steps to reproduce:** Open Add Task dialog → select a case → trigger shows raw CUID
- **Root cause:** Same as BUG-020; additionally, mixed JSX children (`<bdi>` + string + title) in SelectItem worsened the fallback behaviour
- **Fix:** Updated Add Task dialog to use `select-radix`; added `textValue` prop to case SelectItem for explicit trigger display text
- **Priority:** High
- **Status:** Fixed in v0.4.5

### BUG-022 — Settings version hardcoded as v0.4.2
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Settings
- **Steps to reproduce:** Log in as Partner/Admin → Settings → version shows v0.4.2
- **Root cause:** Hardcoded string literal never updated through v0.4.3 and v0.4.4 releases
- **Fix:** Updated `settings/page.tsx` line 65 to `v0.4.5`
- **Priority:** Medium
- **Status:** Fixed in v0.4.5

### BUG-023 — Settings environment label always shows "Production" on staging
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Settings
- **Root cause:** `process.env.NODE_ENV` is always `"production"` on Render regardless of whether the service is staging or production (Next.js requires it for `npm start`)
- **Fix:** Added `NEXT_PUBLIC_APP_ENV` env var; settings page now reads it (`"production"` shows Production, anything else shows Staging). Ahmad must add `NEXT_PUBLIC_APP_ENV=staging` to Render dashboard env vars manually
- **Priority:** Medium
- **Status:** Fixed in v0.4.5 (requires manual Render env var — see instructions)

### BUG-024 — Employee sees Add Case button despite audit recommendation
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Cases
- **Root cause:** Permissions matrix has `createClientCase: true` for EMPLOYEE role; button is shown to all roles; audit recommends hiding for Employee
- **Fix:** Set `createClientCase: false` for EMPLOYEE in `permissions.ts`. Button is guarded by `hasPermission` so it auto-hides. Removed TODO comment from `cases/page.tsx`.
- **Priority:** Low
- **Status:** Fixed in v0.4.5

### BUG-025 — Conflict Check visible to Employee in sidebar
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Sidebar
- **Steps to reproduce:** Log in as Employee → Conflict Check link visible in sidebar
- **Fix:** Added `guard: "role"` to Conflict Check nav item in `sidebar.tsx`, restricting to PARTNER, ADMIN, MANAGER
- **Priority:** Medium
- **Status:** Fixed in v0.4.5

### BUG-026 — Header search fallback redirects to /clients from all non-scoped pages
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Header / Global Search
- **Steps to reproduce:** From Dashboard, Settings, Calendar, or any non-cases/tasks/clients page → type in header search → redirected to /clients
- **Root cause:** Unconditional `router.push('/clients?search=...')` fallback in `onSearch`; v0.4.2 fix only scoped three routes
- **Fix:** Added scoping for `/work-logs`, `/files`, `/users`; replaced fallback with early return for pages without search
- **Priority:** High
- **Status:** Fixed in v0.4.5

### BUG-027 — "Hours (7d)" dashboard card label not translated to Arabic
- **Found by:** v0.4.4 UI/UX staging audit
- **Date:** 2026-05-03
- **Module:** Dashboard
- **Steps to reproduce:** Switch UI to Arabic → dashboard shows "Hours (7d)" in English
- **Root cause:** Hardcoded English string in `dashboard/page.tsx`; missing `dashboard.hours7d` i18n key
- **Fix:** Added `dashboard.hours7d` key to `ar.ts` and `en.ts`; updated dashboard to use `t("dashboard.hours7d")`
- **Priority:** Low
- **Status:** Fixed in v0.4.5

---

## ✅ Fixed Bugs

### BUG-017 — Production crash: DropdownMenuLabel/DropdownMenuGroup Base UI error
- **Found by:** Staging deploy verification
- **Date:** 2026-05-01
- **Module:** Header / Profile Menu
- **Steps to reproduce:** Log in as any role → click the user profile avatar in the top-right header
- **Expected:** Profile dropdown opens normally
- **Actual:** Catastrophic client-side exception (Base UI error #31: `useMenuGroupContext()` called outside a `Menu.Group` ancestor), crashing every page
- **Root cause:** Base UI `MenuPrimitive.GroupLabel` calls `useMenuGroupContext()` and throws when rendered without a `Menu.Group` ancestor. `DropdownMenuLabel` was rendered outside `DropdownMenuGroup` in `src/components/layout/header.tsx`
- **Fix:** Wrapped `DropdownMenuLabel` in `DropdownMenuGroup` in `src/components/layout/header.tsx`
- **Lesson:** `npm run dev` hides Base UI context errors — always run `npm run build && npm start` before pushing to staging
- **Priority:** Critical
- **Status:** Fixed in v0.4.3

### BUG-011 — Global search always redirected to Clients page
- **Found by:** UI/UX staging audit
- **Date:** 2026-05-01
- **Module:** Header / Global Search
- **Steps to reproduce:** Go to Cases or Tasks → type in the header search bar → press Enter
- **Expected:** Search stays on current module page
- **Actual:** Always redirected to /clients?search=...
- **Priority:** High
- **Status:** Fixed in v0.4.2 — onSearch now checks pathname prefix before routing

### BUG-012 — Admin Settings page was blank
- **Found by:** UI/UX staging audit
- **Date:** 2026-05-01
- **Module:** Settings
- **Steps to reproduce:** Log in as Admin → click Settings in sidebar
- **Expected:** Firm info, system info, language toggle, M365 section
- **Actual:** Only rendered `<p>الإعدادات</p>`
- **Priority:** High
- **Status:** Fixed in v0.4.2 — full settings page built with 4 sections

### BUG-013 — Missing "Add Case" button
- **Found by:** UI/UX staging audit
- **Date:** 2026-05-01
- **Module:** Cases
- **Steps to reproduce:** Navigate to Cases module as Partner/Admin/Manager
- **Expected:** Gold "إضافة قضية" button at top-right
- **Actual:** No button — no way to create a case from the UI
- **Priority:** High
- **Status:** Fixed in v0.4.2 — button + dialog added, POSTs to /api/cases

### BUG-014 — Missing "Add Task" button
- **Found by:** UI/UX staging audit
- **Date:** 2026-05-01
- **Module:** Tasks
- **Steps to reproduce:** Navigate to Tasks module
- **Expected:** Gold "إضافة مهمة" button
- **Actual:** No button — no way to create a task from the UI
- **Priority:** High
- **Status:** Fixed in v0.4.2 — button + dialog added, POSTs to /api/tasks

### BUG-015 — Missing "Add Work Type" button
- **Found by:** UI/UX staging audit
- **Date:** 2026-05-01
- **Module:** Services / Work Types
- **Steps to reproduce:** Log in as Admin → navigate to Work Types
- **Expected:** Gold "إضافة نوع عمل" button
- **Actual:** No button — no way to create a work type from the UI
- **Priority:** Medium
- **Status:** Fixed in v0.4.2 — button + dialog added, POSTs to /api/work-types

### BUG-016 — Conflict Check shows stale results during a new search
- **Found by:** Code review (UI/UX audit follow-up)
- **Date:** 2026-05-01
- **Module:** Conflict Check
- **Steps to reproduce:** Search for term A → see results → immediately search for term B → previous results remain visible during fetch
- **Expected:** Previous results cleared immediately; spinner shown; "No conflicts found" if empty
- **Actual:** Stale results remain until new fetch completes, making it appear the search returned nothing
- **Priority:** Medium
- **Status:** Fixed in v0.4.2 — rows cleared before fetch, loading spinner added, no-results message added

### BUG-008 — HR Reports `to` date filter excludes same-day logs
- **Found by:** Claude Code verification (staging review)
- **Date:** 2026-04-18
- **Module:** HR Reports API
- **Steps to reproduce:** Set date range ending today — logs entered today may not appear
- **Expected:** All logs on the final date included
- **Actual:** `lte: new Date(to)` resolves to midnight, cutting off same-day logs
- **Priority:** Medium
- **Status:** Fixed in v0.4.0 — changed to `setHours(23, 59, 59, 999)`

### BUG-009 — `/api/reports` missing `force-dynamic`, risk of prerender cache
- **Found by:** Claude Code verification
- **Date:** 2026-04-18
- **Module:** HR Reports API
- **Steps to reproduce:** Run `next build` — route may be prerendered and return stale/empty data
- **Expected:** Route always runs server-side against live DB
- **Actual:** Missing `export const dynamic = 'force-dynamic'`
- **Priority:** High
- **Status:** Fixed in v0.4.0 — added directive to top of route file

### BUG-010 — CSV export headers always English regardless of UI language
- **Found by:** Claude Code verification
- **Date:** 2026-04-18
- **Module:** HR Reports (client)
- **Steps to reproduce:** Switch UI to Arabic, export CSV — headers are still English
- **Expected:** Arabic column headers when lang is 'ar'
- **Actual:** Hardcoded English headers in all cases
- **Priority:** Low
- **Status:** Fixed in v0.4.0 — headers now conditional on lang parameter

### BUG-004 — Case opening date not shown in Cases table
- **Found by:** User (staging review)
- **Date:** 2026-04-18
- **Module:** Cases
- **Steps to reproduce:** Open Cases module — no date column visible
- **Expected:** "Date Opened" column displaying case createdAt as DD/MM/YYYY
- **Actual:** Column missing entirely
- **Priority:** Medium
- **Status:** Fixed in v0.3.1

### BUG-005 — Column header misalignment in Cases table
- **Found by:** User (staging review)
- **Date:** 2026-04-18
- **Module:** Cases
- **Steps to reproduce:** Open Cases table — headers not aligned above their data columns
- **Expected:** Each header directly above its column
- **Actual:** Headers and data misaligned
- **Priority:** Low
- **Status:** Fixed in v0.3.1 — added colgroup with explicit column widths

### BUG-006 — Case number search returns no results
- **Found by:** User (staging review)
- **Date:** 2026-04-18
- **Module:** Cases
- **Steps to reproduce:** Search for case number e.g. "AN-2026-0001" — no result on PostgreSQL
- **Expected:** Matching case returned
- **Actual:** No results — contains() is case-sensitive on PostgreSQL
- **Priority:** High
- **Status:** Fixed in v0.3.1 — search.toUpperCase() applied to caseNumber contains query

### BUG-007 — Client name not shown next to tasks in Tasks list
- **Found by:** User (staging review)
- **Date:** 2026-04-18
- **Module:** Tasks
- **Steps to reproduce:** Open Tasks list — no client name visible per task
- **Expected:** Client name shown in its own column
- **Actual:** Column missing — case relation did not include client
- **Priority:** Medium
- **Status:** Fixed in v0.3.1 — tasks API updated to include case.client; column added to UI

### BUG-001 — Next.js prerendering DB-hitting API route
- **Found by:** Ahmad
- **Date:** 2025
- **Module:** API / Build
- **Fix:** Added `export const dynamic = 'force-dynamic'` to affected routes
- **Status:** Fixed in v0.1.x

### BUG-002 — Render.com ignoring render.yaml build commands
- **Found by:** Ahmad
- **Date:** 2025
- **Module:** Deployment
- **Fix:** Dashboard overrides yaml — always verify both match
- **Status:** Fixed — documented in ROADMAP

### BUG-003 — Missing prisma db push in build sequence
- **Found by:** Ahmad
- **Date:** 2025
- **Module:** Deployment
- **Fix:** Build script: `prisma generate → prisma db push → tsx seed.ts → next build`
- **Status:** Fixed

---

## Rules

- Never fix a bug without logging it here first
- Bump the patch version when fixing: `v0.3.0 → v0.3.1`
- Move to Fixed section with the version it was resolved in

## v0.7.0 blockers / assumptions — 2026-09-09

- Baseline: 20/20 original tests, TypeScript and lint passed. Preserved source commit: 29bf2e2.
- Resolved command/test failures and exact available diagnostics: docs/verification/resolved-failures.md. Final output files are docs/verification/unit-tests.log, lint.log, build-isolation.log and integration.log.
- Next.js remains 14.2.15 by explicit scope; npm audit reports vulnerabilities (full JSON and summary in docs). Must close before real client data; v0.8.0 target. Seed-data auto-deploy exception accepted by Ahmad.
- Legacy permission checks and auth-only endpoints remain: see docs/AUTHZ_INVENTORY.md. Target v0.8.0; not silently migrated.
- Part A confirmed by user, not independently verified. Remote schema reconciliation, persistent storage, real dump restore, Antigravity visual review and separate implementation review remain operator/reviewer work.
- PostgreSQL 18.4 is the installed local instance (prompt permits local instance as alternative to Docker postgres:16). Used loopback 55437 only.
- Non-provenance model records are protected in demo cleanup, derived from actual Prisma DMMF. Demo fixtures use synthetic example.invalid identities and avoid assigning department/team managers, since those reference rows are protected.
- Existing role-null users are backfilled only in roleId; no department assignment or business record changes occur in reference seeding.
- Test-only storage file public/uploads/test-deny.pdf and local database/cache are gitignored and retained; no user files deleted. .env untouched.
- The factual prompt scan matched environment variable identifiers in the baseline/prompt, not secret values; these required artifacts were inspected before staging.
- Missing-context scoped grants deny. PARTIAL is an existing scope whose previous granted semantics are retained; full scope migration remains v0.8.0.
- Final plain npm ci failed in cmd.exe dependency postinstall on A&N path. Full verbatim evidence: docs/verification/npm-ci.log. Resolved: npm ci passed with the process-local PowerShell lifecycle shell. Initial isolated inventory diagnostics overlapped dependency replacement and reported missing TypeScript library files; rerun after clean install, never interpreted as code failures.
- Clean-install Prisma types were absent before explicit generation; pre-generation diagnostics are in docs/verification/typecheck-before-generate.log. Command sequence corrected to run npm run db:generate before TypeScript/tests.

## v0.7.0 staging recovery — 2026-09-09/10

**Render dashboard command assumption was wrong: actual command was not retrievable in this attempt.** The user reports that it invoked `prisma migrate deploy`, attempted to apply `0_init` to the populated database and failed P3018 (`type MatterStatus already exists`). This contradicts the previous implementation prompt's db-push-plus-seed assumption. The full command and failed-deploy log remain unverified, not inferred from render.yaml.

Recovery blocked before Step 2: no process DATABASE_URL or RENDER_API_KEY, including unsandboxed execution; no values in user/machine environment either. Render MCP configuration added, but OAuth remains Not logged in. No .env credential fallback, remote migrations, env updates, command changes, deploy trigger or push occurred. Sanitized command output: docs/verification/staging-recovery-2026-09-09.md. Part C status table: docs/MIGRATION_BASELINE.md.

Public diagnostics found /login 200, /uploads/anything.pdf 404 and /api/tasks 307 instead of required 401 JSON. No password input appears in server HTML; client rendering was not verified. Wrong-secret login and actual recovery deploy tests are blocked. The recovery commit remains local as explicitly required when Step 4 does not pass.


### Render dashboard command assumption was wrong: actual command was npm install && npx prisma generate && npx prisma migrate deploy && npm run build
- **Found by:** Codex via authenticated Render MCP and failed-deployment logs
- **Date:** 2026-09-10
- **Module:** Staging deployment / migration baseline
- **Expected:** Verify actual Render dashboard settings before selecting a reconciliation path.
- **Actual:** The prior schema-push assumption was false; the dashboard ran migrate deploy against a populated database, attempting 0_init and failing P3018 on MatterStatus.
- **Priority:** High
- **Status:** Diagnosis confirmed; recovery blocked by placeholder process credentials. Dashboard command unchanged.
- **Evidence:** docs/verification/staging-recovery-2026-09-10.md and render-failed-deploy-2026-09-10.json. Target build npm run build; target pre-deploy npm run release after successful ordered reconciliation.


## 2026-09-10 — Staging recovery completed retry

Render dashboard command assumption was wrong: actual command was `npm install && npx prisma generate && npx prisma migrate deploy && npm run build`. This attempted 0_init on an existing schema and failed P3018. Verified original-schema equality before baselining, applied additions, and moved release work to the paid pre-deploy command. REST now confirms `npm run build` and `npm run release`. Recovered: deployment live and all four HTTP assertions passed. See docs/verification/staging-recovery-2026-09-10.md.

## v0.7.0 implementation review corrections — 2026-09-10

Fixed: undefined PARTIAL scope previously returned granted without a resource predicate; now denies, with regression coverage. Build verification initially stalled in restricted execution; telemetry-disabled retry completed. A simultaneous retry could not open an in-use log file; separate retry log retained. npm view initially failed through restricted network/cache and its error text could not parse as JSON; successful registry retry used authorized network access and a local cache. No live credentials were printed.

## Continuous v0.8.0 fixes / assumptions

- React 18's ordinary runtime has no cache export: replaced attempted React cache use with AsyncLocalStorage per-route snapshots, avoiding both test failure and cross-request grants.
- Undefined PARTIAL remains denied; reference policy now uses only explicit scopes. Editable existing settings are never automatically overwritten.
- System Admin legal/file permissions are locked OFF; technical and own-task capabilities are explicit. Admin Staff can see case/client operational data to review task changes, but has no financial or matter-content key by default. These choices are fully listed in SECURITY.md.
- Auditing unknown-email login failures uses AuthenticationEvent with no actor or identity material, since AuditLog requires an existing user FK. Known-account events remain AuditLog.
- Existing null password hashes make UI-only first login impossible; scripts/bootstrap-partner.ts provides an explicit, process-secret, audited bootstrap for an existing active Partner with no hash. It does not create or reset seeded staging accounts.
- No-file-deletion instruction takes precedence over removing legacy module files; their authority/exports are removed, and stubs remain.
- Newer Next.js advisories have no 14.2 fix. December-specific upgrade is complete; overall pilot gate 4 remains partial under the no-15 instruction.
- Staging process URL remains unavailable. No version-specific staging backup, shadow diff or migration occurred. To avoid an unbacked migration through auto-deploy, v0.8.0 and dependent migration commits remain local until the required backup is available; independent v0.9.0 code proceeds.

## v0.9.0 — 2026-09-10

Fixed immediate application of regular-user task edits: changes now remain proposals until approved. Prevented repeated approval resetting completed tasks, concurrent double review, multiple pending requests, stale JSON application, and audit/task partial writes. Soft deletion now removes tasks from dashboard, notifications, calendar data and reports while retaining change history. Regression evidence: docs/verification/v090-http-final.log (17 groups), v090-tests-final.log (65 tests).
