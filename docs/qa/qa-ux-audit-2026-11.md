# QA/UX audit — what a first-time user hits (v0.10.0, 2026-11-29)

**Scope:** onboarding, every module, both languages, desktop (1366 px) and mobile (390 px), the six roles, plus the known risks left open since September.
**Defects:** 40 (Critical 1 · High 15 · Medium 11 · Low 13) — listed with repro steps, role, language and viewport in `BUGFIX.md` → "v0.10.0 client acceptance QA/UX audit" (BUG-028 – BUG-067).
**Outcome:** 24 fixed, 1 Critical mitigated (gate 5 stays open), 15 scheduled for v0.10.1.

## Scope and limits (read first)

| Item | What was done |
|---|---|
| Environment | Local production build (`next start`) of each version, behind the same `STAGING_BASIC_AUTH` middleware as staging, against a disposable PostgreSQL 18 (127.0.0.1:55437). Data: all migrations, reference seed, demo seed, and the QA fixture (`scripts/qa-local-fixture.ts`): one login per role, a first-login account, 200 tasks across all statuses, a client with a long Arabic name. |
| Browser | Headless Chromium (Playwright core 1.60), locales ar-SA / en-GB, timezone Asia/Riyadh, with mobile emulation (touch) at 390×844. |
| Staging | **Not browsed with credentials.** No `DATABASE_URL`/`RENDER_API_KEY` in this process, and the agent may not enter passwords on `an-law-firm.onrender.com` (not a test-labelled host). Unauthenticated check only: live, 401 + Basic challenge, same JSON body as the local "before" build. |
| Not covered | Real iOS Safari / Android Chrome devices (390 px emulation only), real screen readers, file survival across a real Render redeploy, Render logs. |
| Tools | `scripts/qa-browser-sweep.cjs` (runs every route per role/language/viewport; records HTTP ≥ 400, console errors, horizontal overflow, Latin text outside `bdi`/`dir=ltr` in Arabic mode, unlabeled controls, load time; screenshots) and `scripts/qa-acceptance-flows.cjs` (scenarios). Raw output: `docs/qa/evidence/before/sweep-report.json`, `docs/qa/evidence/after/sweep-report.json`, `docs/acceptance/evidence/acceptance-results.json`. |

## 2a. Onboarding path

| Step | Before (v0.9.1) | After (v0.10.0) |
|---|---|---|
| Open the site with no credentials | Browser Basic-auth prompt; **Cancel shows a raw English `{"error":"Unauthorized"}`** (BUG-029). Chrome's prompt does not show the realm text, so nothing explains what to enter. | Same prompt; Cancel shows a bilingual page explaining both steps, who to contact, and a "Try again" link (`docs/acceptance/evidence/onboarding-00-site-access.png`). |
| The exact two-step login | 1) Browser prompt: the **site-access** username/password (one shared credential, held by Ahmad in the ignored `docs/backups/.staging-basic-auth.local`). 2) Firm sign-in page: **personal work email + personal password** (temporary at first). | Unchanged mechanism; documented for users in `docs/acceptance/QUICK_START_AR.md`. |
| Login page | Arabic only on first visit (language switch only after login), no firm name or logo, generic error, no forgot-password guidance (BUG-044) | Firm name + logo, language switch, generic error kept (no account enumeration), forgot-password guidance ("contact a Partner or the System Admin"), lockout hint (5 attempts → 15 min) |
| Forced first password change | Rules shown; no confirmation field; no sign-out; unstyled errors (BUG-045) | Intro text, rules shown before submitting, confirmation field with a mismatch message, sign-out, account email shown |
| First screen per role | Loads for all six roles; English name and raw role code (e.g. `PARTNER`) in Arabic; logo broken everywhere (BUG-030); sidebar offered modules that answer 403 for System Admin, Accountant and Admin Staff (BUG-031) | Localized name/role; logo fixed; sidebar gated by the same permission each page's API requires |

**Likely reason the firm sees "problems on the site":** most probably they never got past step 1 or 2. Only one Partner account has a password (LAST_SESSION 2026-09-10), the Basic-auth cancel page was an English JSON error, and anyone who did get in as a non-Partner saw broken modules in the sidebar (BUG-031), a broken logo (BUG-030), English strings (BUG-037), and the "Files" page could not upload at all (BUG-032). This is UNKNOWN until the firm confirms; the client summary asks them to retry after real accounts are issued.

## 2b. Module sweep

Each route was visited for each role in Arabic at 1366 px. Partner and Employee were also visited in English and at 390 px in both languages. Totals for the before and after builds are below (section "Before/after sweep metrics").

| Module | Findings | Status |
|---|---|---|
| Dashboard | English name + raw role in AR (BUG-037); skeleton forever if the summary fails (BUG-054) | Fixed / v0.10.1 |
| Clients | English table and form labels (Name, Phone, Email, # Cases, Status) | Fixed |
| Cases | English headers, raw `OPEN`/`HIGH` codes; `/api/users` 403 → empty assignee list for 4 roles (BUG-043) | Fixed |
| Matters | "All Statuses" English | Fixed |
| Tasks (+ Approvals) | Description blank in the other language (BUG-033); Arabic users forced to fill the English title (BUG-041); delete without confirmation (BUG-034); list lost client/case/assignee (BUG-040, a regression of BUG-007); header search ignored; > 3 s with 200 tasks (BUG-039); approver edits not visible in the UI (BUG-036); no back link or request date (BUG-051); cramped value column for long text (BUG-063); no inline approve (BUG-059) | Fixed except BUG-059/063 (v0.10.1) |
| Work logs | "My logs" English headers and "Total hours:" | Fixed. No functional defect found in create/list for the tested roles; a full work-log data-entry pass was not scripted (see 2d). |
| Services / Work types | English headers; shown only to System Admin although Partners hold `manageWorkTypes` | Fixed (shown to roles with `manageWorkTypes`) |
| Files | No upload UI, no delete, no heading/empty/error states, English API errors (BUG-032); storage not durable on Render (BUG-028) | Fixed / mitigated |
| HR Reports | Employee filter called the retired `/api/auth/users` (404); "roles.undefined"; selects showed raw "all" (BUG-038) | Fixed |
| Audit Log | English headers, raw user IDs, no paging, full user rows in API (BUG-050) | Fixed |
| Notifications | "Mark all read" English; no heading, empty state, date or task name; never marked read; bell never refreshed (BUG-046); "+9" badge in RTL (BUG-064) | Fixed / BUG-064 v0.10.1 |
| Conflict Check | Loads for permitted roles; no defect found | — |
| Settings (Users, Permissions, Departments) | Users: confirmation missing, wrong error text (BUG-034, BUG-042); Permissions: raw `perm.category.*` keys, raw scope codes, 199 unlabeled checkboxes (BUG-037, BUG-049); Departments: no defect found | Fixed |
| Global | Header title "Dashboard" on sub-pages (BUG-047); icon buttons without names (BUG-049); nested `<main>` (BUG-062); two `h1` (BUG-056); English close label in dialogs (BUG-057) | Fixed / v0.10.1 |

**RTL / dates / numbers:** dates and times are shown in Riyadh time through `Intl` with `timeZone: Asia/Riyadh` and wrapped in `<bdi dir="ltr">`; no flipped numbers were seen in the screenshots. Latin fragments in Arabic (emails, case numbers, file names, sizes) are now isolated. The long Arabic client and employee names wrap without horizontal overflow at 390 px (overflow check: 0 px on every route, before and after).

**Keyboard:** **not verified.** The scenarios drive forms with clicks and fills. The forms use native inputs, buttons and Radix selects (keyboard-operable by design), but no keyboard-only pass was scripted or done by hand. Scheduled as a manual check with the staging re-run (LAST_SESSION, Ahmad's action 3).

## 2c. Known-risk checks

| Risk | Result |
|---|---|
| Uploads on ephemeral storage | **Critical (BUG-028).** `UPLOAD_DIR=/opt/render/project/src/.uploads` with no disk (LAST_SESSION 2026-09-10). Render rebuilds the service filesystem on every deploy, so uploads are lost. The redeploy test could not be run on staging. Fixed now: uploads are paused on Render until `UPLOAD_STORAGE_DURABLE=true` (503 + bilingual banner, `files-render-guard-ar.png`). Durable fix = Render disk (Ahmad). **Gate 5 open.** |
| Session expiry at 12 h | Before: a generic "Unable to complete this action" with no reason; navigation redirected to `/login` with no message or return path. After: in-place sign-in dialog keeps typed text; navigation goes to `/login?next=…&expired=1` with a message and returns afterwards (`session-expired-*.png`). |
| Basic auth + app session on mobile | 390 px Chromium with touch emulation: Basic credential then app login completes with no loop, in both languages. Real iOS Safari / Android Chrome: **UNKNOWN** (not available). |
| Notifications | Approvers receive `TASK_PENDING_APPROVAL`; requesters receive approved / change approved / change rejected; links open the right task (acceptance "2c-notifications"). New notifications name the task. |
| Performance | Before: tasks list 3.0–4.9 s (all roles, both viewports); clients 4.4 s once (Admin Staff). After (scenario timings, 200 tasks): dashboard 0.83 s, tasks 1.45 s, approvals 1.01 s, quarterly HR API 0.26 s. These are local numbers; staging latency is UNKNOWN. |
| Console errors / 4xx–5xx | Before: one console error on **every** page (logo 400), plus 403/404 calls listed per role in the sweep report. After: see the metrics below. |
| Accessibility | Gold text contrast 2.7:1 → ink 6.0:1; pending badge 4.1:1 → 6.0:1; muted text #6B6B6B 5.1:1 (passes). Icon buttons and checkboxes labelled. Tajawal renders Arabic diacritics (the ـَ ـُ ـِ marks in "اعتُمدت"/"رُفضت" in the history screenshots) without clipping. |

## 2d. Old "remaining staging feedback" items

These items are not recorded in ENHANCEMENTS.md or ROADMAP.md (UNKNOWN origin). Each was judged against current behaviour:

| Item | Still stands? | Action |
|---|---|---|
| Notes on tasks | Yes — only rejection and review notes exist | BUG-053, v0.10.1 (needs a migration) |
| Breadcrumbs | Partly — task detail had no way back | Back link added (BUG-051); full breadcrumbs not added |
| Work-log fixes | No specific failure reproduced. English headers fixed; the HR report's work-log data now loads its employee filter | Closed with evidence (sweep); re-open with specifics if the firm reports one |
| Calendar display | Yes — placeholder banner only | BUG-052, v0.10.1 (task due-date calendar); Outlook in v1.0 |
| Notifications expansion | Partly — the basics were missing | BUG-046 fixed; email/other event types not added |

## Before/after sweep metrics

Generated by `node scripts/qa-sweep-compare.cjs`. Each sweep ran the same routes: six roles in Arabic at 1366 px, plus Partner and Employee in English and at 390 px in both languages.

| Metric (all runs) | Before (v0.9.1) | After (v0.10.0) |
|---|---|---|
| Page visits | 263 | 264 |
| HTTP ≥ 400 responses | 322 | 33 |
| Console errors | 341 | 40 |
| Pages with broken logo (image 400) | 263 | 0 |
| Distinct 403/404 calls by role/page | 41 | 27 |
| Pages > 3 s | 13 | 6 |
| Tasks list median / max (ms) | 3477 / 4888 | 2005 / 3389 |
| Pages with horizontal overflow | 0 | 0 |
| English-only strings in Arabic mode (distinct, excluding names/data) | 194 | 18 |

**Remaining 403s (27).** All come from the sweep opening every route by URL for every role. In the after build none of these routes is linked for those roles: System Admin and Accountant on Clients, Cases, Matters, Work logs and Files; Admin Staff on Matters and Files; non-admins on Settings › Permissions and the work-log dashboard. The API refusal is correct. The page should say "no permission" instead of rendering empty (BUG-066, v0.10.1).

**Remaining > 3 s visits (6).** Partner's first run (/work-logs 3.0 s, /work-logs/my-logs 4.6 s, /work-logs/dashboard 3.2 s), which includes the server loading each route for the first time; Partner EN /settings 4.2 s; Employee EN /approvals 5.7 s; Employee EN 390 px /tasks 3.4 s. Sweep timings include waiting for the network to go idle (bell and sidebar polling), so they overstate what users see. The targeted timings measured when content appears are all < 1.5 s (dashboard 0.83 s, tasks 1.45 s, approvals 1.01 s). Re-measure on staging during Ahmad's re-run; this is not counted as a defect.

**Remaining Latin text in Arabic mode (18).** Demo-data names ("تجريبي EMPLOYEE", "General"), and acronyms or product names inside Arabic sentences that are not isolated ("تصدير CSV/PDF", "Microsoft 365", "Azure", "Outlook", "(UTC+3)"), the English firm name on Settings, and the Matters search placeholder (BUG-067, Low).

Screenshots: `docs/qa/evidence/before/` and `docs/qa/evidence/after/`, named `<role>-<lang>-<width>-<route>.png`.


## v0.10.1 follow-up (2026-11-30)

Generated by `node scripts/qa-sweep-compare.cjs after v0101` (full sweep: same routes, roles, languages and viewports):

| Metric (all runs) | v0.10.0 | v0.10.1 |
|---|---|---|
| Page visits | 264 | 264 |
| HTTP ≥ 400 responses | 33 | 2 |
| Console errors | 40 | 2 |
| Distinct 403/404 calls by role/page | 27 | 2 |
| Pages > 3 s | 6 | 4 (all /calendar, fixed after this sweep — see below) |
| Tasks list median / max (ms) | 2005 / 3389 | 1757 / 2604 |
| English-only strings in Arabic mode | 18 | 10 (demo-data names + one Settings title, since isolated) |

- **Remaining 403s (2):** Accountant → Work logs (`/api/clients`, `/api/cases`). This is BUG-068, a permission contradiction for the firm to decide.
- **Calendar** was slow in that sweep (3.1–5.8 s) because every visible task link prefetched its page and the whole task list was fetched. After windowing the task query and turning off link prefetch, a targeted re-check (`docs/qa/evidence/v0101-calendar/`, all roles and viewports) measured /calendar 1.5–2.5 s, /tasks 1.5–2.7 s and /approvals 1.3–3.0 s, with 0 HTTP errors and 0 console errors.
- A targeted re-check of /settings and /tasks (`docs/qa/evidence/v0101-recheck/`) found 0 HTTP errors, 0 console errors and no unisolated Latin text.
- The shared `BidiStr` helper had its own bug, visible on the calendar banner: a trailing space inside the LTR run glued "Outlook" to the next Arabic word, and "(UTC+3)" was reordered. Fixed and unit tested (`src/lib/bidi-segments.ts`).
