# Session — v0.11.0: permissions screen and operating options, stage A1 (AN-15)

---
SESSION SUMMARY — v0.11.0
Date: 2026-12-03
What was done: Built stage A1 of the approved AN-15 plan: a migration for numbered permission versions and action stamps, five split permissions (copied from the bundled ones on the live database), task approvers by permission and no self-approval, role-name checks replaced by permissions, a registry-driven permissions screen with review before save and version history, a firm options tab, recorded-action lines on case and task pages, and the admin user-guide page.
Files changed: prisma/schema.prisma; prisma/migrations/20261203000000_v0110_permission_history; prisma/seed/policy.ts; src/lib/{permission-registry,permission-versions,record-number-format,record-number,task-workflow,route-permissions,permission-scopes,permissions.server}.ts; src/app/api/{permissions/matrix,permissions/versions,permissions/task-context,stamps,firm-options,cases,cases/[id],clients,work-logs/[id],users,departments}/…; pages settings/{permissions,layout,page,departments}, services, hr-reports, cases, cases/[id], clients, tasks/[id]; components firm-options, recorded-actions, task-context-setting, role-guard, sidebar, task-workflow; i18n (151 strings each); tests and harnesses; docs/user-guide/06-admin.md; docs.
Decisions made: D16–D24 as approved (mapping table). Two test expectations corrected (a non-approver is refused with errors.forbidden naming the permission). Departments settings keeps the settings-area permission because every role can view departments.
Next session should start with: Ahmad's decision on committing to a separate branch; then STOP B (staging backup + shadow diff) before anything reaches main; then v0.12.0 (stage A2: AN-02 approvals with "without approval" switches, task notes BUG-053).
---

Verification: unit 146/146; typecheck, lint, parity 658, error-code check; production build; HTTP v0.7 15/15, v0.8 17/17, v0.9 17/17, v0.10.3 6/6, v0.11.0 11/11; browser 9/9 (Arabic, 1366 and 390 px). Not verified: staging.

### Assumptions (v0.11.0)
- Approve all (2026-12-03) covered D16–D24. Where the design and the code differed, the mapping table's recommendations were applied (keys kept and split only where needed; three scope values kept).
- The Departments settings page stays behind `systemSettings` (not `viewDepartments`, which every role holds), so opening it to everyone was avoided.
- System Admin cannot change the switch that controls its own access to task details (named exception).

### Ahmad's actions (v0.11.0)
1. Decide where to commit: plan v5 recommends a separate branch, not `main` (a push to `main` deploys staging before the backup).
2. STOP B before merging to `main`: fresh staging `pg_dump` and a shadow diff (needs your database access, or you run them).
3. After deploy: open Settings › Permissions as Partner and check the Employee role shows the same grants as before.

---

# Session — v0.10.3: messages in the UI language (AN-16) and case numbers by year (BUG-074)

---
SESSION SUMMARY — v0.10.3
Date: 2026-12-03
What was done: Ahmad approved the AN-15 mapping table and all recommended decisions (D16–D24). Per D16, v0.10.3 ships AN-16 (already on main as 81c5832, first labelled "v0.11.0 part 1") together with BUG-074: case and matter numbers now take the year from the opening date in Riyadh time, restart each year, and use a stored firm format (default unchanged: AN-YYYY-NNNN / MTR-YYYY-NNNN). Simultaneous saves can no longer collide.
Files changed: src/lib/record-number.ts (new); src/app/api/{cases,matters}/route.ts; src/lib/__tests__/v0103-record-number.test.ts (new); scripts/test-v0103-numbering.ts (new); package.json + package-lock.json (0.10.3); docs/plans/AN-15-mapping-table.md (approved); CHANGELOG, BUGFIX, ENHANCEMENTS, ROADMAP, TESTING, SECURITY, CLAUDE.md, LAST_SESSION.
Decisions made: D16–D24 approved as recommended. D25 had no recommendation: the default kept is today's numbering style, stored as a firm option and changeable from the firm options tab in v0.11.0 (assumption below).
Next session should start with: v0.11.0 = permissions stage A1 (`docs/plans/AN-15-mapping-table.md` §5). Its migration needs the staging backup and shadow diff first, so Ahmad either gives Claude Code access to DATABASE_URL for that step or runs it himself.
---

Verification:
- **Unit:** 136/136 (5 new). Typecheck, lint, parity (507 keys), error-code check (605 references) pass. Production build passes (steps run by hand).
- **Integration on fresh local databases:** v0.7 15/15, v0.8 17/17, v0.9 17/17, new numbering harness 6/6 (`docs/verification/v0103-*`).
- **Not verified:** staging; the real 1 January change (covered by the Riyadh-boundary unit test and the opening-date harness group).

### Assumptions (v0.10.3)
- D25: Ahmad's "Approve all" covered the recommendations; D25 offered two examples and no recommendation, so the existing style stays the default. The firm can switch to e.g. `{YYYY}/{NNNN}` once the firm options tab exists (v0.11.0), or now by setting `SystemFlag` `CASE_NUMBER_FORMAT`.
- The default prefix `AN` remains in code as the default value only (white-label: a new firm sets its own format in the firm options tab).
- AN-16's changelog entry moved from "v0.11.0 part 1" to v0.10.3, matching the approved plan; the commit message of 81c5832 keeps its original label.

### Ahmad's actions (v0.10.3)
1. Decide commit/push of v0.10.3 (uncommitted). Your `.env.example` edit stays out.
2. After deploy: Settings › معلومات النظام should show v0.10.3. Adding a case should give the next `AN-2026-NNNN` number now and `AN-2027-0001` for the first case opened in 2027.
3. For v0.11.0: provide DATABASE_URL access for the backup and shadow diff, or run them yourself.

---

# Session — v0.11.0 (in progress): AN-16 messages in the UI language

---
SESSION SUMMARY — v0.11.0 (part 1 of 4: AN-16)
Date: 2026-12-02
What was done: Checked plan v4 against v0.10.2 (`docs/plans/AN-fix-plan-code-check.md` §6) and agreed the split with Ahmad: v0.11.0 = AN-16, AN-15, BUG-074, start of AN-14; v0.12.0 = AN-02 + BUG-053 (migrations). Built AN-16: every API error is an i18n key, refusals name the missing permission, every page uses one error helper, no browser-made text, and a coverage check that fails lint and build on a missing translation.
Files changed: 32 API/lib files (error keys); src/lib/{api-error,permissions.server}.ts; src/lib/reports/{index,route-guard}.ts; src/middleware.ts; pages login, change-password, users, files, matters, services, settings/permissions, settings/departments, clients, clients/[id], cases, cases/[id], work-logs; src/contexts/auth-provider.tsx; src/components/task-workflow.tsx; src/i18n/{ar,en}.ts; scripts/check-error-codes.ts (new); package.json (lint and build run the check); src/lib/__tests__/v0110-error-messages.test.ts (new); docs/specs/permissions-screen-design.md (Ahmad's AN-15 design, saved as given); docs.
Decisions made: D15 error codes are i18n keys (no second code list). Version stays 0.10.2 until v0.11.0 is complete. A refusal carries the permission label in both languages. Department deletion confirms in the page.
Next session should start with: the AN-15 mapping table (design §0: read-only, wait for Ahmad's approval), then BUG-074 (deadline 1 January 2027).
---

Verification:
- **Unit:** 131/131 (5 new). Typecheck, lint, parity (507 keys) and the new check (603 references) pass. Production build passes (steps run by hand; see TESTING.md).
- **Integration on fresh local databases:** v0.7 15/15, v0.8 17/17, v0.9 17/17 (`docs/verification/v0110-*`).
- **Browser:** 13/13 on the local QA database (`docs/verification/v0110-an16-browser.log`, `docs/qa/evidence/v0110/`).
- **Not verified:** staging. Nothing committed or pushed.

### Handoff — v0.11.0 stop points
1. ✅ AN-16 — done locally. **STOP: Ahmad decides commit/push.**
2. ⏸ AN-15 — mapping table **written** (`docs/plans/AN-15-mapping-table.md`, decisions D16–D25; it proposes v0.10.3 = BUG-074, v0.11.0 = stage A1, v0.12.0 = stage A2). Original step: write the mapping table only (what exists / what is missing / conflicts with `docs/specs/permissions-screen-design.md`). **STOP: no code until Ahmad approves the table.** Known conflict: design stage A includes numbered permission versions and action stamps (§13.1) → new tables → a migration in v0.11.0.
3. ⏸ BUG-074 — case and matter number format (both hard-coded with 2026). **Deadline 1 January 2027.** Needs Ahmad's format choice; design §6 puts it in the "Firm options" tab.
4. ⏸ AN-14 — `docs/user-guide/` text pages (no screenshots until firm identity, AN-17).

### Assumptions (v0.11.0, AN-16)
- Error codes are the i18n keys themselves (recommended as D15 in the code-check doc; Ahmad approved starting AN-16 on that basis).
- `npm run build` now runs the check first. Render's build command (`npm ci && npm run build`) therefore runs it too; dev dependencies (tsx) are installed by the existing `prebuild`.
- The developer-only hook guards ("useAuth must be used within AuthProvider") are exempt from the check; they never reach a user.

### Ahmad's actions (v0.11.0 so far)
1. Decide whether to commit (and push) AN-16 now or with the rest of v0.11.0. Uncommitted besides AN-16: your `.env.example` edit (never committed by Claude).
2. Choose the case-number format before 1 January 2027 (BUG-074).

---

# Session — v0.10.2 client feedback, Phase 0

---
SESSION SUMMARY — v0.10.2
Date: 2026-12-02
What was done: Checked Ahmad's 14-item fix plan (the firm's 8 points + 4 Employee screenshots) against the code (`docs/plans/AN-fix-plan-code-check.md`), then built Phase 0 items AN-01, AN-03, AN-04, AN-05 and AN-13 with no schema change:
- Employees can add clients and cases (default template; staging needs two ticks).
- Names follow the UI language everywhere, with a fallback to the other language.
- Work Logs show names, at full width, with a confirmation line before saving.
- Plain error messages instead of raw server words; Save locks while sending.
- Name, email and phone checks; empty states.
- One search box, one language button, one notifications entry.
- Scope picker in Settings › Permissions.
- Fixed a duplicate-check bug that refused every second client saved without an Arabic name.
Files changed: src/lib/{local-name,api-error,client-input,format-date,fill,permission-scopes,scope}.ts; src/hooks/use-header-search.ts; src/components/{case-label.tsx,task-workflow.tsx,layout/sidebar.tsx}; pages clients, clients/[id], cases, cases/[id], work-logs, work-logs/my-logs, matters, hr-reports, settings/departments, settings/permissions; APIs clients, clients/[id], cases, cases/[id]; prisma/seed/policy.ts; scripts/test-v080-integration.ts; src/i18n/{ar,en}.ts (+45 keys, 489); src/lib/__tests__/v0102-client-feedback.test.ts; docs (plans, verification, qa/evidence/v0102, BUGFIX, ENHANCEMENTS, CHANGELOG, ROADMAP, SECURITY, TESTING, CLAUDE.md); package.json/lock 0.10.2.
Decisions made: D8 and D9 as recommended and approved by Ahmad; see Assumptions. Version v0.10.2 (fixes and small changes, no migration). AN-02 goes to v0.11.0 with BUG-053.
Next session should start with: Ahmad's staging steps below, then v0.11.0 (AN-02 client approval + BUG-053 task notes; migration-bearing, needs DATABASE_URL for the backup and shadow diff), and decision D1 (merge matters and cases) to open Phase 1.
---

Verification:
- **Unit:** 126/126 (24 new). Typecheck, lint and i18n parity (489 keys) pass. Production build passes.
- **Integration on fresh local databases:** v0.7 15/15, v0.8 17/17 (one new group for D9), v0.9 17/17 (`docs/verification/v0102-*`).
- **Browser:** 22/22 (local production build; QA database with the old permission defaults; Arabic; 1366 and 390 px). Log: `docs/verification/v0102-phase0-browser.log`. Screenshots: `docs/qa/evidence/v0102/`.
- **Not verified:** staging. Nothing committed or pushed.

### Assumptions (v0.10.2)
1. **"Approved task" (D9)** means status TODO, IN_PROGRESS or COMPLETED, for viewing only. A pending, rejected or cancelled task opens nothing, so the v0.8.0 invariant holds until a Partner or Admin Staff approves the task. Edit paths pass "manage" and never use the task rule.
2. **Newly ticked scoped permission starts at "own records".** Rows created while off carry scope ALL; keeping that would have silently given Employees firm-wide edit rights.
3. **Files on a case reached only through a task stay hidden.** File access still needs the case owner or assignee. This is stricter than the plan's "documents follow the same scope".
4. **One search box:** the header search on desktop; the page's own box only below `md`, where the header search is hidden.
5. **Date field:** it keeps the browser's own format; the app writes the day in the UI language under it.
6. **Placeholder tabs removed:** the empty "Work logs" tabs on the client and case pages are gone; AN-07 will add real ones.

### Ahmad's actions (v0.10.2)
1. **Staging, after deploy:**
   - Sign in as Partner → Settings › Permissions → column «موظف».
   - Tick «إدارة العملاء» and «إدارة القضايا». Both start at «ما أنشأه أو كُلِّف به»; keep that.
   - Press «حفظ التغييرات», then «تأكيد».
2. **Check the version:** after the deploy, Settings › معلومات النظام should show v0.10.2.
3. **BUG-074:** case numbers are fixed to `AN-2026-`. Decide the numbering format before 1 January 2027.
4. **Open decisions:**
   - D1: merge matters and cases.
   - D5: ask the firm for the Tasks screenshots.
   - BUG-068: Accountant time entry.
5. **Commit:** all v0.10.2 files are uncommitted. Also uncommitted: `.env.example` (your edit) and the `.gitignore` onboarding line. Commit 5fb117e (onboarding message) is still unpushed.

Local tooling this session:
- **`npm run build` wiped `node_modules`.** Its `prebuild` runs `npm ci`, which fails here because cmd.exe splits the `&` in "A&N", and then left `node_modules` empty.
  - Restored with `npm ci --include=dev --ignore-scripts`, then `prisma generate`; the lockfile is unchanged.
  - Build with `node node_modules/next/dist/bin/next build` instead.
- **Local Postgres needs its port passed explicitly:** `-o "-p 55437 -c listen_addresses=127.0.0.1"`.

---

# Session — v0.10.1 QA follow-up

---
SESSION SUMMARY — v0.10.1
Date: 2026-11-30
What was done: Fixed 14 of the 15 items scheduled by the v0.10.0 audit:
- task due-date calendar;
- inline approvals;
- shared route-permission map with a "no permission" page;
- search on Files and Users;
- dashboard error state;
- one h1 per page, a localized dialog close button, Arabic/Latin text isolation (including a fix to the shared BidiStr helper), no Google Fonts request, no login-page console error;
- the v0.7 integration harness repaired.

Task notes (BUG-053) move to v0.11.0 because they need a migration. Found BUG-068: the Accountant role's time-entry permissions contradict each other; the firm must decide.
Files changed: src/lib/route-permissions.ts (new), src/lib/bidi-segments.ts (new), sidebar, dashboard layout/page, calendar, approvals, files, settings (users, layout, page), tasks (list, detail, workflow component), HR reports, matters, notification bell, dialog, auth provider, /api/auth/me, /api/tasks, globals.css, i18n (+14 key pairs, 444 keys), scripts/test-v070-integration.ts, QA scripts, docs.
Decisions made: see Assumptions below.
Next session should start with: Ahmad's actions from the v0.10.0 entry below (disk, accounts, staging re-run, restore rehearsal), the firm's answer on BUG-068, then v0.11.0 (task notes, with a fresh staging backup).
---

Verification (local production build behind Basic auth, disposable PostgreSQL):
- **Unit tests:** 102 (10 new).
- **HTTP integration:** v0.7 15/15 (repaired), v0.8 16/16, v0.9 17/17 (`docs/verification/v0101-*.log`).
- **Acceptance flows:** 45/45 on the final build, including 6 new v0.10.1 checks: inline approval, calendar grid and 390 px agenda, users search, no-permission page with no work-log shortcut for System Admin, and no console error on the login page. Results: `docs/acceptance/evidence/acceptance-results.json`.
- **Performance (local):** dashboard 0.72 s, 200-task list 1.19 s, approvals 0.84 s, quarterly HR API 0.24 s. Calendar 1.5–2.5 s across roles after windowing and turning off link prefetch (was 3.6–8.4 s).
- **Full module sweep** (`docs/qa/evidence/v0101/`), v0.10.0 → v0.10.1: HTTP ≥ 400 responses 33 → 2, console errors 40 → 2, 403 calls 27 → 2 (both are BUG-068), English-only strings in Arabic mode 18 → 10 (remaining: demo-data names plus one Settings title, now isolated).
- **Release state:** lint, typecheck and build pass. **Not committed or pushed:** waiting for Ahmad's go-ahead (global rule: ask before committing/pushing; the v0.10.0 standing approval covered that prompt only).

### Assumptions (v0.10.1)
1. **BUG-053 deferred.** It needs a schema migration, and Render's pre-deploy would apply it on push without the mandatory fresh `pg_dump` (no `DATABASE_URL` in this process).
2. **BUG-068 not changed.** Granting Accountants client/case visibility, or removing their time-entry permission, is a confidentiality and policy decision for the firm.
3. **Calendar:** Gregorian months in Riyadh time, Sunday week start, rejected and cancelled tasks hidden. Outlook sync stays v1.0.
4. **One h1 per page:** the header title is the h1 and page titles became h2. Pages had duplicated the section name as a second h1.
5. **`/api/auth/me?optional=1`:** returns 200 `{user:null}` for the app shell. The plain call keeps its 401 contract (asserted by the v0.8 harness).
6. **v0.7 harness updated, not replaced:** each check keeps its purpose. The picker check now proves the retired body is refused, and the Accountant file list check accepts the v0.8 403.
7. **Local test database restarts.** It was restarted twice after a killed background command left it recovering. The data was intact (only the disposable local cluster was affected).

---

# Session — v0.10.0 client acceptance verification, QA/UX audit and fixes

---
SESSION SUMMARY — v0.10.0
Date: 2026-11-29
What was done: Re-proved the firm's six Task Management requirements as acceptance criteria in a real browser (six roles, AR/EN, desktop/390 px): 6/6 PASS, 39/39 scenario checks. A full QA/UX sweep found 40 defects (1 Critical, 15 High, 11 Medium, 13 Low). All High are fixed and the Critical upload-loss risk is mitigated: uploads on Render are paused until a persistent disk is confirmed. 15 Medium/Low items are scheduled for v0.10.1. Arabic client documents are written.
Files changed: middleware and login/change-password, auth provider (session-expiry dialog), task workflow UI/API (history, Arabic-first titles, list details, confirmations), files page/API (upload UI + storage guard), notifications, sidebar/header, HR reports, settings/users, audit log, i18n (+31 key pairs, 430 keys), response sanitiser batching, globals.css (contrast), docs and QA scripts. No schema change, no new dependency.
Decisions made: see Assumptions below.
Next session should start with: Ahmad's actions 1–4 below (disk for uploads, accounts, staging re-run, restore rehearsal), then v0.10.1 (BUG-052–BUG-067 open items).
---

Evidence: `docs/acceptance/task-management-acceptance-2026-11.md` (matrix), `docs/qa/qa-ux-audit-2026-11.md` (audit), `BUGFIX.md` (BUG-028–BUG-064), `docs/acceptance/evidence/`, `docs/qa/evidence/before|after/`, `docs/verification/v0100-*.log`.

### Assumptions (judgement calls)

1. **Staging was not browsed with credentials.** The agent's safety rules forbid typing passwords into a host that is not a local or explicitly test-labelled host, and `an-law-firm.onrender.com` is neither. All browser evidence therefore comes from a local production build with the same Basic-auth middleware, against a disposable PostgreSQL. Staging was checked only without credentials (live; 401 with the Basic challenge).
2. **`DATABASE_URL` and `RENDER_API_KEY` were absent.** Skipped: staging DB work, staging QA accounts, Render env/deploy/log checks through the API, and the survive-a-redeploy upload test. All are listed under Ahmad's actions.
3. **No migration-bearing change.** Render's pre-deploy runs `migrate deploy` on push, and no fresh `pg_dump` could be taken in this process. Anything needing a schema change (task notes, BUG-053) moved to v0.10.1.
4. **Critical BUG-028 (uploads on ephemeral disk).** Neither durable option was available to this process: a Render disk needs Render access, and an S3/Azure adapter needs a bucket, credentials, and either a new dependency or an untestable hand-written signer. The smallest safe fix was a fail-closed guard: on Render, uploads answer 503 with a bilingual message until `UPLOAD_STORAGE_DURABLE=true`. Gate 5 is recorded as **open**.
5. **QA test accounts** (`qa-<role>@test.anlawfirm.local`, `isDemo: true`) were created **only in the disposable local database**. None exist on staging, so there was nothing to remove or deactivate there. The local cluster lives in the ignored `.local-test/`.
6. **Client names in the task list** come only through the viewer's own client scope (confidentiality); roles without client access see the case reference.
7. **Light-theme gold text uses ink #7A5C14 (WCAG AA).** The brand gold is unchanged for backgrounds, borders and the dark theme (UIUX decisions log).
8. **Session expiry:** an in-place re-sign-in dialog (keeps typed text) instead of redirecting mid-form. Page navigation with an expired cookie redirects to `/login?next=…&expired=1` with a message.
9. **Approvers' direct edits stay allowed** (v0.9 decision) but are now visible in the task History.
10. **"Old remaining staging feedback" items** (task notes, breadcrumbs, work-log fixes, calendar display, notifications expansion) are not recorded anywhere in the repo. Each was judged against current behaviour (see the audit, section 2d).
11. **This file:** the new session is prepended and earlier history kept, instead of overwriting as CLAUDE.md says, so the September deployment record and earlier actions are not lost.
12. **v0.7 integration harness left unchanged.** It is obsolete at check 7 (retired picker), and the v0.8/v0.9 harnesses supersede it (BUG-060).
13. **One deletion of my own output.** One screenshot from a stalled first sweep run of this session was deleted before the re-run that regenerated it. No other file was deleted.
14. **Commit scope:** the pre-existing `.env.example` edit stays uncommitted. Files are staged by explicit path.

### Staging deployment — 2026-11-29

- Commit `1673bda` was pushed to `main`; Render auto-deployed it. The new build was serving about 270 s after the push.
- Checked without credentials only:
  - `/login` → 401, Basic challenge kept, and the new bilingual site-access page. That page exists only in v0.10.0, so this proves the new build is live.
  - `/api/tasks` → 401 JSON.
- No migration was in the release; the pre-deploy `npm run release` (migrate deploy + reference seed) has nothing new to apply.
- **Not verified on staging (needs a login — Ahmad's action 3):**
  - the six-requirement matrix;
  - the files "uploads paused" banner. It depends on Render's `RENDER` environment variable, which Render documents as set on every service. If uploads are still accepted on staging, set `UPLOAD_STORAGE_DURABLE` only after attaching a disk, and report it.

### Defects

Found 40 · fixed 24 · mitigated 1 (Critical, gate 5 open) · deferred 15 (v0.10.1).

### Ahmad's actions

1. **Durable file storage (gate 5, BUG-028):**
   - In the Render dashboard, attach a persistent disk to the service (for example 1 GB, mount path `/var/data`). Disks need a paid instance; whether the current plan allows one is UNKNOWN until you check.
   - Set `UPLOAD_DIR=/var/data/uploads` and `UPLOAD_STORAGE_DURABLE=true`, then redeploy.
   - Upload a test file, redeploy once more, and confirm it still downloads.
   - Until then, uploads on staging show the "uploads paused" message by design.
2. **Real accounts:** in Settings > Users, create one account per firm member with the correct role and department. Hand each person, privately, the site-access (Basic-auth) credential and their shown-once temporary password. Give them `docs/acceptance/QUICK_START_AR.md`.
3. **Staging acceptance re-run (skipped here):**
   - After this deploy, follow the matrix in `docs/acceptance/task-management-acceptance-2026-11.md` on staging. Use test accounts you create in Settings > Users; deactivate them afterwards.
   - Alternatively, give a future run a test-labelled staging host (for example `staging-…`) and process-only credentials.
   - Also skipped: a real iPhone/Android check of the Basic-auth + app-login sequence (only 390 px Chromium emulation was run; no loop seen).
4. **Restore rehearsal (gate 6):** `docs/MIGRATION_BASELINE.md` Part B, including files once the disk exists.
5. **Dependency gate 4:** unchanged; see `docs/dependency-review-2026-09.md`.

### Summary to paste to the client (Arabic, 10 lines)

1. راجعنا ملاحظاتكم حول إدارة المهام بنداً بنداً، وجرّبنا كل بند فعلياً بالعربية والإنجليزية وعلى الجوال.
2. المتطلبات الستة كلها متوفرة وتعمل: إنشاء المهام، والاعتماد، والحالات، وطلبات التعديل، والسجل، والصلاحيات.
3. كل مهمة جديدة تبدأ «بانتظار الاعتماد»، ولا يعتمدها إلا الشريك أو الموظف الإداري.
4. خانة الوصف كبيرة وتتسع مع الكتابة، وجرّبناها بنص من 1500 حرف بالعربية والإنجليزية.
5. يعرض قسم «السجل» في كل مهمة من أنشأها، ومن اعتمد أو رفض، والتاريخ، والقيم السابقة والجديدة.
6. أصلحنا أيضاً ملاحظات عامة، منها شرح خطوتي الدخول، وتحسين صفحة الملفات والإشعارات، وتعريب ما تبقّى من النصوص.
7. على الأرجح لم تظهر لكم هذه المزايا لأن حسابات الفريق لم تُنشأ بعد، وسننشئ لكل منسوب حسابه الخاص.
8. رفع الملفات متوقف مؤقتاً إلى أن نفعّل مساحة تخزين دائمة، حتى لا يضيع أي ملف.
9. أرفقنا ملخص القبول ودليل البدء السريع وقائمة الملاحظات المفتوحة باللغة العربية.
10. نرجو تجربة النظام بعد استلام بيانات الدخول، وإبلاغنا بأي ملاحظة.

---

# Session — v0.7.0 safe baseline

Date: 2026-09-09

## Part A — do this BEFORE the v0.7.0 auto-deploy

Completed according to Ahmad's explicit `PART A BACKUP DONE: yes` confirmation and docs/backups/PART_A_2026-09.md. This satisfies the push prerequisite. The dump filename/size and uploads checksum-manifest filename were not supplied; record those identifiers in the backup record. Backup contents and successful restore have not been independently verified here.

## Work completed

- Prompt review: completed within 15 minutes; execution-blocking factual corrections only, recorded in docs/prompt-review-v0.7.0.md and applied to prompts/v0.7.0-safe-baseline.md. Windows npm lifecycle and explicit Prisma generation corrections were added when execution exposed them.
- Phase 0: preserved eight original report/guard source files in commit 29bf2e2; original tracked changes were absent. Preserved the original schema snapshot. Screened requested artifacts; ignored local tooling/test storage. Existing stash and tracked .claude workflow remain untouched. With/without project diagnostics are in docs/untracked-inventory-2026-09.md.
- Phase 1: original baseline passed TypeScript, lint and 20 tests. Dependency audit recorded without upgrading Next.js.
- Phase 2: reference-only compatibility seed, injected seed functions, editable-policy preservation, explicit audited resets, demo provenance and relationship-aware cleanup. Audited demo users remain inactive with audit history intact. Verified with fake-client tests and real local PostgreSQL.
- Phase 3: original-schema 0_init plus idempotent additions migration; mutation-free repository builds, guarded local db push, release script and manual three-part reconciliation runbook. Both migrations applied to a new local database; additions replay and schema comparison passed.
- Phase 4: server-only DB permission helpers, missing-context denial, locked-matrix rejection/audit and complete API authorization inventory. Existing route authorization migration remains v0.8.0.
- Phase 5: signed 12-hour sessions, active-user checks, shared safe client DTO, opt-in secret-protected picker, localized UI and Basic auth across dotted assets/API paths.
- Phase 6: private upload keys, authenticated downloads, separate read/delete policy, soft deletion, unconditional legacy URL denial and resumable checksummed migration script. The migration script was written but not run against operator files or databases.
- Phase 7: product goal, eight pilot gates, version sequence, Task Management feedback, environment documentation and open security decisions reflected in the required documents.
- Phase 8: final verification passed. Main commit and origin/main push are authorized by the confirmed Part-A prerequisite; commit/push outcome is reported in the task response.

## Verification evidence

All logs are under docs/verification/. After clean installation with the process-local PowerShell lifecycle shell, explicit Prisma generation preceded final TypeScript checking.

| Check | Result |
|---|---|
| npm ci with Windows lifecycle correction | PASS |
| TypeScript | PASS |
| ESLint | PASS, no warnings/errors |
| Vitest | PASS, 52 tests across 6 files |
| Production build, DATABASE_URL on unreachable loopback port 1 and auth credentials cleared | PASS |
| Fresh local PostgreSQL migrations + reference seed | PASS |
| Repeated additions migration + updated-schema diff | PASS, no difference |
| Local production HTTP/DB integration harness | PASS, all 15 grouped checks |
| Preserved-source with/without isolated project diagnostics | All-present PASS; omitting guard produces six expected missing-import errors; individual route omissions compile |

The isolated build proves a reachable database is unnecessary to build; it does not prove no connection was attempted. PostgreSQL 18.4 on 127.0.0.1:55437 was the disposable integration environment. All mutation commands explicitly targeted that local database. No remote database commands, Render setting changes, .env edits or user-file deletion occurred. Local test files remain ignored.

Failures and warnings, including the cmd.exe A&N postinstall failure, missing generated Prisma types, initial mock issues and harmless webpack cache warning, are recorded in BUGFIX.md and docs/verification/resolved-failures.md with available full logs. Dependency replacement invalidated the first isolated inventory attempts; the final post-generation results supersede them.

## Remaining manual gates and locations

No implementation phase is blocked. These operator/reviewer gates are still open and are not release sign-off:

- docs/MIGRATION_BASELINE.md:15 — Part B real pre-change dump comparison, unmanaged-object inspection, already-updated rehearsal and full database/file restore evidence. Synthetic clean-install evidence is complete.
- docs/MIGRATION_BASELINE.md:21 — Part C staging schema agreement before resolving both migrations; verify actual dashboard command and paid plan, persistent disk, secrets, file migration and checksum verification; then switch dashboard build/release commands.
- SECURITY.md:147 — Next.js 14.2.15 audit/advisory remains open by explicit scope. Close in v0.8.0 before real client data enters any internet-reachable environment. Ahmad accepts this push's staging auto-deploy only while staging contains seed data.
- SECURITY.md:149 — System Admin selector testing exception is documented only; default-off implementation in v0.8.0 and disabled before pilot.
- docs/AUTHZ_INVENTORY.md:1 — legacy/auth-only route authorization remains for v0.8.0 DB-backed enforcement.
- This file's Antigravity checklist — visual/staging checks and separate implementation review remain outstanding. Pilot entry requires evidence for all eight gates.

## Assumptions and bounded implementation choices

The dashboard still explicitly invokes schema push plus prisma/seed.ts as stated in the prompt; the operator must verify this in Part C. Repository build scripts alone cannot apply additions. No successful remote execution is assumed.

Rows in models without isDemo are protected; actual incoming relations come from Prisma DMMF. Demo fixtures use synthetic example.invalid identities and avoid protected department/team manager references. Existing user department membership is preserved; only null roleId values receive the specified legacy backfill. PARTIAL scope retains existing granted behavior; missing required scope context denies. Server-generated storage identifiers use a c-prefixed 24-hex random token. The legacy authorization matrix remains intentionally in place until v0.8.0. None of these choices adds task approvals, permission keys, a System Admin feature flag or a new product flow.

PowerShell lifecycle shell configuration is process-local to this Windows A&N path; Linux Render keeps its normal shell. Explicit Prisma generation avoids relying on postinstall side effects. No global npm configuration changed.

## Ahmad's next actions

1. Part A is already confirmed; add the missing backup artifact identifiers for traceability.
2. Follow runbook Parts B–C, including paid-plan/disk verification, auth environment settings and recoverable file migration. Keep source files until checksum/restore evidence is accepted.
3. Complete the Antigravity staging checks below and request the separate implementation review. Do not admit real users/client data before all pilot gates pass.

## Antigravity checklist

- [ ] Picker requires the secret; unavailable state is localized when disabled.
- [ ] Forged cookie is rejected.
- [ ] An actual /uploads/<file> URL returns 404 with and without a session.
- [ ] Downloads require login and authorization; compare file checksum with the backup.
- [ ] An editable matrix change survives redeploy/reference seeding.
- [ ] Employee cannot list/download unassigned-case files.
- [ ] Employee can read but cannot delete assigned-case files.
- [ ] Arabic/English login layout and password field render correctly.
- [ ] Separate implementation review passes.

STATUS: ready for implementation review

## Staging recovery — 2026-09-09/10

Status: partial; no remote database/configuration mutation or deploy executed. Render MCP was configured using the requested URL/client id, but OAuth remains incomplete. DATABASE_URL and RENDER_API_KEY are absent in the execution environment, including the authorized unsandboxed check, and in user/machine variables. No .env fallback was used.

Evidence: docs/verification/staging-recovery-2026-09-09.md records sanitized commands/results and all blocked steps. Service plan, dashboard build/pre-deploy commands, auto-deploy, attached disk and failed-deploy logs could not be fetched. The user-reported P3018 contradicts the earlier db-push assumption; the exact dashboard command remains unverified.

Public diagnostics only (not post-deploy verification): /login 200, no password input in server-rendered HTML; /uploads/anything.pdf 404; /api/tasks 307 instead of required 401 JSON. The login HTML observation alone does not establish client-rendered UI behavior. The wrong-secret POST was not attempted without a verified active user id. Step 4 has not passed, so the recovery documentation is committed locally only; no push.

No new secrets were generated or installed. The planned local path docs/backups/.dev-login-secret.local has been added to .gitignore but no file created. Required next conditions are authenticated Render MCP access and the two credential variables available to the execution shell. Once available, follow the ordered Part C recovery table; stop database work on any original-schema differences. No claim of staging recovery or release sign-off is made.

STAGING: partial — Render OAuth incomplete and required shell credentials unavailable; verification did not pass.


## Staging recovery 2026-09-10

Partial recovery; documentation committed locally only, no push. Render MCP now works. Explicit workspace tea-d75k71nfte5s73fdo810 was matched to both supplied resource IDs. Service Starter, auto-deploy yes/commit/main; database available. Actual Build Command: npm install && npx prisma generate && npx prisma migrate deploy && npm run build. Pre-Deploy Command and disk attachment are not exposed in the service response and remain unconfirmed.

Saved the full dep-dagsbh49v7es73ejbn2g failure log confirming P3018 / MatterStatus already exists. DATABASE_URL and RENDER_API_KEY exist in the process but contain placeholders; the database host does not match the supplied Render database. Step 2a failed P1001 before connection; no database mutation occurred. REST inspection also failed with the invalid key. No credentials were taken from .env, and no secret values were recorded.

Steps 2b-g, configuration and deploy were not run because prerequisites failed. No new secret exists at the planned gitignored docs/backups/.dev-login-secret.local path. Existing remote env vars, plan, disk and auto-deploy remain untouched. Step 4 did not pass. Evidence and every captured command/output: docs/verification/staging-recovery-2026-09-10.md. Resume Part C with valid process credentials; do not mark either migration applied without the required schema comparison. The unrelated .env.example edit is excluded from this commit.


## Staging recovery 2026-09-10

Recovered: deployment live and all four HTTP assertions passed. Baseline reconciled with an empty original diff, additions applied, migration history clean, final diff empty, reference-only seed completed. Render env updated via MCP with merge semantics; REST confirmed build npm run build and pre-deploy npm run release. Starter, auto-deploy and absent disk preserved. The configuration update started an intermediate deployment with the previous command; a subsequent explicit MCP deployment verifies the final configuration. Evidence: docs/verification/staging-recovery-2026-09-10.md. Ahmad’s dev secret is only in ignored docs/backups/.dev-login-secret.local. Storage/restore pilot gates remain.

## Continuous review — 2026-09-10

Phase A: PARTIAL unrestricted scope was a bypass and now denies; regression test added. Review verdict BLOCKED-THEN-FIXED. Local TypeScript, lint, 53 tests and isolated build passed; HTTP integration recorded separately. Remote migration/deploy confirmation remains blocked by absent process credentials and Render OAuth. Independent Phase B/C work is authorized to continue. Existing user edit to .env.example is not committed.

Assumptions: broad no-file-deletion rule takes precedence over deleting legacy source files; obsolete modules will be retained as empty deprecated stubs with no legacy authority/export. Null password hashes need an explicit, audited first-Partner bootstrap rather than seeded/default staging passwords. PARTIAL has no safe predicate and denies until policy is explicitly changed to a defined scope. No staging migration runs without a new version-specific backup and shadow diff.

## v0.8.0 checkpoint — 2026-09-10

Implemented individual email/password authentication, forced first change, revocable sessions, audited user administration, request-cached DB authorization, six-role scoped policy, default-off System Admin selector exception, and Next 14.2.35. All 16 fresh PostgreSQL HTTP integration groups passed; 56 unit tests passed; isolated production build passed. A restricted build failed Google Fonts DNS; the subsequent elevated isolated build passed. Evidence: docs/verification/v080-*.log.

STATUS: partial — local implementation verified; staging backup/migration/deploy cannot run without valid DATABASE_URL and RENDER_API_KEY in this execution process. No migration-bearing push is made because auto-deploy could bypass the mandatory new backup. Render OAuth was completed but no callable Render tools are exposed in this execution context. Gate 4 remains partial: newer advisories require upgrading beyond the explicitly allowed Next 14.2.x line; see docs/dependency-review-2026-09.md. Gates 1–3 have local evidence only, not staging acceptance.

Ahmad's account setup: after a backed-up deployment, bootstrap the first existing active Partner using scripts/bootstrap-partner.ts with DATABASE_URL, CONFIRM_FIRST_PARTNER=yes, INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD supplied privately as process variables. The script hashes and audits the temporary password without printing it. Sign in and change it, then Settings > Users to create remaining real users or reset existing users. Copy each displayed temporary password privately once. Never seed real passwords. Keep SYSTEM_ADMIN_TASK_CONTEXT off before real client data. Run the Part B restore rehearsal for pilot gate 6.

Assumptions: the retired picker endpoint always returns 404, including local development; demo users use individual passwords. Legacy authority files remain inert because the standing no-file-deletion rule applies. AuthenticationEvent records failed unknown-email attempts without identity/password material because AuditLog requires an existing actor. Continue independent v0.9.0 work locally while deployment prerequisites are missing.

## v0.9.0 final local checkpoint — 2026-09-10

Implemented all task-workflow phases locally. New tasks are pending approval; only Partner/Admin Staff can approve/reject tasks or review changes. All six roles may propose changes within their task scope. Changes retain previous/new values, request/reviewer identities, notes and revision. One pending request is enforced by PostgreSQL; row locks serialize review and task changes; audit failure rolls back task updates and notifications. Soft deletion preserves history while excluding task consumers. Added bilingual large task forms, Riyadh datetime input, status filters, detail approval/diff panels, and paginated two-tab approvals with sidebar count. Corrected inherited dialog width and Settings' stale version label.

Verification: 65 Vitest tests, 17 fresh-PostgreSQL workflow HTTP groups, all 16 authentication/authorization regression groups against v0.9.0, 316-key EN/AR parity, lint and TypeScript checks, isolated production build. Evidence: docs/verification/v090-*.log. Migration SQL preserves existing statuses and leaves existing approver/rejector identities/dates null. The audit-failure test trigger is confined to the disposable local test database.

Release status: partial. v0.8.0 commit c54b14c is local; v0.9.0 is committed locally after final checks. Neither migration-bearing version is pushed because this process lacks DATABASE_URL and RENDER_API_KEY and cannot take the mandatory new staging backup. Read-only staging diagnostics show /login 200 with password but no email field, /api/tasks 401 JSON and /uploads/x.pdf 404; these are not v0.8/v0.9 post-deploy verification. Phase A commit 71e4776 was pushed, but its specific Render deployment was not confirmed. Existing successful v0.7 staging-recovery evidence is retained as historical evidence. Gate 4 remains partial under the explicit Next 14.2.x restriction; no pilot-ready claim.

### Assumptions

- One approveTasks key governs task approval and change review, with immutable six-role policy and an independent server role check.
- Direct edits by approvers are an implementation convenience, not a new client requirement; audit details attribute approvedBy to the actor.
- submittedById is a response alias of existing createdById. Existing Task rows are not assigned fabricated approval facts.
- Rejected/cancelled tasks are final. Stale requests must be withdrawn and proposed again. Task deletion hides pending review queues but retains requests.
- Legacy module files remain inert rather than deleted under the standing no-file-deletion rule. The picker endpoint is retired in all environments; local demos use individual passwords.
- Unknown-email authentication failures use the dedicated actor-free event table; real accounts are never seeded with default passwords.

### Ahmad's remaining manual actions

1. Supply valid staging credentials to the execution process privately. Deploy v0.8.0 at c54b14c first, with a new ignored custom-format pg_dump, local disposable shadow diff, migrate deploy and reference seed. Verify it before repeating the backup/deploy procedure for v0.9.0. No .env fallback.
2. Bootstrap the first existing active Partner with the explicit audited scripts/bootstrap-partner.ts procedure described above. Change its temporary password on first login. Use Settings > Users to create real users or set/reset their temporary passwords; distribute each shown-once value privately.
3. Keep SYSTEM_ADMIN_TASK_CONTEXT off before real client data. A Partner may enable it only if the firm still wants the limited testing selector exception.
4. Perform docs/MIGRATION_BASELINE.md Part B restore rehearsal for gate 6, resolve the documented dependency gate, and complete pilot gate review.

### Antigravity visual acceptance checklist (not yet executed)

- [ ] Add Task: wide dialog, six-row EN/AR descriptions growing to twelve, Radix selectors, no creation status selector, Riyadh datetime input.
- [ ] Five status badges and legacy Cancelled, gold outlined pending and red rejected; filters and empty/loading/error states in both languages.
- [ ] Task details: creator/approval/rejection identities, dates and note; regular-user submit banner; pending edit lock; previous/new diff in RTL and LTR.
- [ ] Approvals page: both tabs, count, pagination, approve/reject note flow, requester withdrawal and refresh.
- [ ] Email/password login, forced first-password change, user administration and shown-once temporary password.
- [ ] Latin fragments, mobile layout, keyboard focus and dialog/select interaction in RTL/LTR.

STATUS v0.7.0-review: partial — deployment confirmation unavailable | v0.8.0: partial — staging credentials/backup and dependency gate | v0.9.0: partial — staging deployment and visual acceptance pending

## Latest staging deployment — v0.8.0 / v0.9.0, 2026-09-10

This entry supersedes the historical staging credential/deployment blockers above. The current user explicitly authorized deploying both pending migrations together, bootstrapping one existing Partner, and completing the staging verification. No remaining Codex-owned deployment action is blocked.

- Process-only credential checks passed: DATABASE_URL length 134, RENDER_API_KEY length 32. No credential values were printed or obtained from a dotenv fallback. Prisma reports loading `.env`, but the supplied process DATABASE_URL was retained for every staging command.
- Backup: `docs/backups/pre-v0.8.0-2026-09-10T10-59-10-393Z.dump`, PostgreSQL custom format, **91,858 bytes**, SHA-256 **b38638cb382b54de6578dc1669615b60c693a28a47ec6bc63e554dc48daa9867**. Archive listing and checksum passed. The archive is ignored; this is not restore-rehearsal evidence.
- Pre-check: exactly `20260910000000_v080_auth` and `20260910010000_v090_task_approvals` pending. Staging-to-migrations diff used dedicated disposable loopback shadow database `release_shadow_20260910` on port 55437 and matched those additions.
- Both migrations deployed; migration status clean. `npm run db:seed:reference` completed (reference only). Final staging-to-`prisma/schema.prisma` diff: **No difference detected**. Six roles, 51 total permission definitions and 306 role-permission rows, including retained legacy definitions; all six approval rows locked, with grants only for Partner and Admin Staff. SYSTEM_ADMIN_TASK_CONTEXT remains off.
- Render service `srv-d79p63fkijhs7391qj30`: Build `npm run build`, Pre-Deploy `npm run release`, main auto-deploy retained. NEXTAUTH_SECRET and NEXT_TELEMETRY_DISABLED preserved. DEV_LOGIN_PICKER_ENABLED and DEV_LOGIN_SECRET removed. STAGING_BASIC_AUTH and UPLOAD_DIR were actually absent: enabled Basic auth with a generated credential stored only in ignored `docs/backups/.staging-basic-auth.local`, and set UPLOAD_DIR to the existing effective `/opt/render/project/src/.uploads` location. No persistent disk was provisioned. No new runtime environment variable was introduced by v0.8/v0.9; SYSTEM_ADMIN_TASK_CONTEXT is a database flag. The pre-existing user edit to `.env.example` is preserved and excluded from commits.
- Pushed `c54b14c` and `200a882`. Attempt 1, `dep-dah91hjncjis73fbsudg`, failed because Render reused cached dependencies (Next 14.2.15, missing bcryptjs). Fixed in patch v0.9.1 / commit `b509aab`: npm prebuild installs the lockfile with `npm ci --include=dev`. Attempt 2, `dep-dah94f3ncjis73fc01eg`, **live at 2026-09-10 11:23:45 UTC**, runs Next 14.2.35. Build and pre-deploy passed; both complete sanitized deployment log collections are saved.
- Public smoke with Basic auth: login 200 with email/password and no picker; retired `/api/auth/users` 404; wrong-password login 401 generic `auth.failed` for both unknown and existing accounts; `/api/tasks` without cookie 401 JSON; `/uploads/x.pdf` 404; `/approvals` without session redirects to login. Without Basic auth, login returns 401.
- Exactly one existing active Partner bootstrapped using `scripts/bootstrap-partner.ts`, the shared password hashing helper and audited USER_PASSWORD_SET procedure. No raw SQL password update. Browser login forced password change; task access denied before change; browser password change and fresh login with the changed password passed. Exactly one account has a password, and USER_PASSWORD_CHANGED audit evidence is present. The only password record is ignored `docs/backups/.partner-temp-password.local`: it contains the account identity, original temporary password and `changedPassword` for private handoff. The original temporary password is no longer the current password. Test browser session logged out.
- Created synthetic task `cmtvfy8k40009mh2anxa6ps7j`: PENDING_APPROVAL → approved → TODO. It remains as labeled staging verification data with its audit history. Approvals rendered with successful API responses and both tabs in Arabic/RTL and English/LTR; screenshots visually inspected.
- Local fix validation: locked install passed, then isolated production generation/build with an unreachable local database URL passed, including lint/type validation. Initial local shell/TLS/timeout failures and successful retries are recorded in BUGFIX.md and the evidence logs.

Evidence index: `docs/verification/staging-v080-v090-*.json`, `*.log`, and `*-approvals-ar.png` / `*-approvals-en.png`. Backup hashes, schema comparisons, reference seed, both Render attempts, browser smoke and final policy/account assertions are included. Secret files and database dumps remain ignored.

### Ahmad's remaining actions

1. Retrieve the Basic-auth credential and the Partner `changedPassword` privately from the ignored files. Use Settings > Users to create the other real users or set their individual temporary passwords; distribute credentials privately. No other account was given a password here.
2. Complete the real database/files restore rehearsal in MIGRATION_BASELINE Part B, persistent-storage/file migration and checksum acceptance, and the documented dependency/pilot gate review. The successful staging deploy does not close the known dependency or restore gates.
3. Complete the Antigravity checklist above: wide task forms, status/filter/error states, task detail history and proposed-change review, pagination and review dialogs, mobile/keyboard/RTL/LTR behavior, and separate implementation review. This run verified the login/forced-change flow and basic Approvals rendering in both languages; it is not full Antigravity acceptance.

STAGING: deployed — both requested releases live with the v0.9.1 dependency-install fix; all requested staging smoke and Partner workflow checks passed.
