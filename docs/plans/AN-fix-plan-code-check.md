# AN fix plan — checked against the code

| | |
|---|---|
| **Plan checked** | `AN-LawFirm-Fix-Plan.md` v2, 2 Dec 2026 (client's 8 points + 4 employee screenshots); v4 in §6 |
| **Code checked** | `main` at `5fb117e` (v0.10.1 + onboarding doc); §6 at `1afbc56` (v0.10.2) |
| **Method** | Read-only: schema, default permission seed, API routes, pages. No database, no staging, nothing run. |
| **Date** | 2026-12-02 |

The plan's own warning was that every "likely cause" needed confirming in code. This file does that, item by item, and lists what the plan could not see from screenshots.

> **Status 2026-12-02:** Phase 0 items 1–5 (§5) are implemented in v0.10.2 with D8 and D9 as recommended. D9 counts only **approved** tasks (TODO / In progress / Completed), so a task awaiting approval cannot open a case. Newly ticked scoped permissions start at "own records". See CHANGELOG v0.10.2 and BUGFIX BUG-069–BUG-074.

---

## 1. Verdict per item

| Item | Plan's guess | What the code shows | Verdict | Size (revised) |
|---|---|---|---|---|
| **AN-01** Employee can't add client | UI/server mismatch, or server ignores the permissions page | Server **does** read the permissions page (DB). The default policy simply gives Employee no `manageClients`. The Add button is shown to everyone anyway. | Cause confirmed, second half wrong | S |
| **AN-13** Visibility scope per role | New feature | **Already in the data model and API.** `RolePermission.scope` = ALL / OWN / OWN_DEPARTMENT, enforced server-side by `clientScope` / `caseScope`. Employee default is already "OWN". Missing: a scope picker in the matrix UI, and "OWN" does not count clients reached through an assigned **task**. | Mostly exists | S–M (was M) |
| **AN-03** Client name follows UI language | Picker reads English name | Confirmed in 6 places. A fallback helper exists (`personName` in `task-workflow.tsx:19`) but is used only by Tasks. | Confirmed | S |
| **AN-04** Work logs show codes | `select` shows value, not label | Confirmed exactly: Work Logs is the **only** page still on the Base UI `Select`, which shows the raw id after a pick unless given `items`, and its trigger is `w-fit` (narrow). Every other page already uses `select-radix`. | Confirmed | S for the bug; M with the rest of AN-04 |
| **AN-05** Screenshot polish | 10 points | All 10 confirmed in code (details §2). Two are not app bugs: the date format and probably the email field (browser behaviour). | Confirmed | M |
| **AN-02** Client approval | New feature | No client status exists (`isActive` only). **Matters already have an approval flow** (`PENDING_APPROVAL`, `approvedBy`, `approvedAt`) to copy. | New work, pattern exists | M |
| **AN-06** Merge matters + cases | Check whether parallel or nested | **Parallel tables**, both hang off Client. Tasks and hearings link only to Case; work logs and files link to both. Work-log API **requires a case**, so time cannot be logged on a matter at all. | Confirmed parallel | L |
| **AN-07** Client file as hub | New | Client page already has tabs (Cases / Work logs / Files) but labels are hard-coded English and there is no Tasks tab or quick-add. | Partly exists | M–L |
| **AN-08** Sidebar 9 → 6 | — | Employee sees exactly the 9 items the plan lists. Language switch is in header **and** sidebar; notifications in bell **and** sidebar. | Confirmed | S |
| **AN-09** Work types to Settings | Probably admin-only already | Confirmed: `/services` needs `manageWorkTypes`, which Employee does not have. Only the move is left. | Confirmed | S |
| **AN-10** Tasks | Blocked on screenshots | Still blocked (D5). Status filter and search exist; "My tasks" and "Overdue" filters do not. | Blocked | ? |
| **AN-11** Manual calendar | New | Calendar shows task due dates only (v0.10.1). A `Hearing` model exists in the schema with **no API or UI** — a starting point. | New work | L |
| **AN-12** Outlook | Separate scope | Unchanged; `Hearing.outlookEventId` and `WorkLog.outlookEventId` fields already reserved. | — | L |
| **AN-14** User guide | New | No `docs/user-guide/` yet. | New | M then S |

---

## 2. Evidence (file:line)

**AN-01**
- `prisma/seed/policy.ts:219`: the `EMPLOYEE` entry has `viewClients: OWN` and no `manageClients`, `manageCases` or `approve*`.
- `src/app/api/clients/route.ts:46-50`: POST checks `manageClients` from the DB, so turning it on in Settings › Permissions would work today with no code change.
- `src/app/(dashboard)/clients/page.tsx:97`: the Add button has no permission check.
- `src/app/(dashboard)/clients/page.tsx:75`: shows the server's raw `"Forbidden"` text.
- The submit button is never disabled, which is why the screenshot showed three stacked toasts.
- Cases page already hides Add correctly (`canUser(user,"manageCases")`), so the plan's guess of "the same problem on cases" is wrong. It is a different problem: Employee has no `manageCases`, so they cannot add a case at all (see §3.1).

**AN-03**: English-only renders.
- `cases/page.tsx:166` (table) and `:213` (client picker in "Add case").
- `cases/[id]/page.tsx:48`.
- `clients/[id]/page.tsx:57`.
- `work-logs/my-logs/page.tsx:54` (client) and `:56` (work type).
- `clients/page.tsx` list uses `lang==="ar" ? nameAr : name` with **no fallback**, which gives a blank cell.

**AN-04**
- `src/app/(dashboard)/work-logs/page.tsx:13` imports `@/components/ui/select` (Base UI).
- `src/components/ui/select.tsx:44` sets the trigger to `w-fit`.
- Plan item "show the list of past logs": a separate `/work-logs/my-logs` page already exists, but it shows English names, the case number only, and the browser-locale date.

**AN-05**
| Point | Finding |
|---|---|
| Raw `Forbidden` | Confirmed (`clients/page.tsx:75`). The same `err.error ?? …` pattern is on Work Logs. |
| Double submit | Confirmed: no `disabled` while saving. |
| Hide what's not allowed | Clients Add button only (Cases and Tasks already gate). |
| Dialog title "العملاء" | Confirmed: `DialogTitle` uses `clients.title`. A correct key (`cases.addCase`-style) is missing for clients. |
| Validation | Only English name is `required`. No phone or email format check, client or server. |
| Email field shows user's email | Field starts empty in code. This is browser autofill (`type="email"`, no `autoComplete="off"`). Easy to stop. |
| Empty tables | Confirmed: no empty state on Clients or Cases. |
| Cases column "القضايا" | Confirmed: header uses `cases.title` = "القضايا". No search box on the Cases page. |
| Date `02-Dec-2026` | Native `<input type="date">`. The browser and operating system decide that format, not the app. A fix means a custom date field, so it is more than a label change. |
| "قابل للفوترة" twice | Confirmed: `workLog.billable` is both the label and the first button. |
| Two searches / two language buttons / two notification entries | Confirmed (`clients/page.tsx` local search plus header search; `sidebar.tsx:156` and `header.tsx:144`). |

**AN-13**
- `prisma/schema.prisma` `RolePermission.scope`.
- `src/lib/scope.ts` `clientScope`: OWN = created by me, or has a case assigned to or created by me.
- `src/app/api/permissions/matrix/route.ts:39` already accepts and saves `scope`.
- `src/app/(dashboard)/settings/permissions/page.tsx:97` only sends a change when `granted` flips. There is no scope control.

**AN-06**
- `Matter` (approval flow, department, `matterNumber`) and `Case` (status string, priority, `caseNumber`) are separate.
- `Task.caseId` and `Hearing.caseId` link to Case only.
- `WorkLog` and `File` carry both `caseId` and `matterId`.
- `src/app/api/work-logs/route.ts:71` rejects a log without `caseId`.

---

## 3. Things the plan could not see

1. **The Employee end-to-end path in §12 fails at step 2, not step 1.**
   - Even after AN-01, Employee has no `manageCases`, so they cannot open a case for the client they just added.
   - Work logs require a case, so the employee cannot log time either.
   - The plan's §10 template says Employee may add cases. That has to be granted (D8 below).
2. **Duplicate-check bug (blocks adding clients even for Partners).**
   - The form sends `nameAr: ""` when Arabic is left blank, and the API stores `""` (`clients/route.ts:77`).
   - The duplicate check matches `nameAr equals ""` (`:63`).
   - So after **one** client with no Arabic name exists, every later client without an Arabic name is rejected as "Possible duplicate client".
   - Fix: skip empty values in the check. Belongs in AN-01.
3. **Approval must not ride on `isActive`.** `PUT /api/clients/[id]` lets anyone with `manageClients` set `isActive` (`clients/[id]/route.ts:76`). If AN-02 reused `isActive` as "approved", an employee could approve their own client. AN-02 needs its own status field, writable only by approvers.
4. **White-label is not in place yet.**
   - The firm's name is hard-coded in `i18n/ar.ts` (8), `i18n/en.ts` (9), `middleware.ts`, `header.tsx`, `sidebar.tsx` and `app/layout.tsx`.
   - There is no firm-name or logo setting.
   - The plan states the principle but has no task for it. Suggest **AN-15 — firm identity from Settings**.
5. Client page tab labels are hard-coded English (`clients/[id]/page.tsx:72-74`).
6. Work Logs billable toggle uses dark-theme hover colours (`hover:text-white`, `work-logs/page.tsx:185,197`), so the text disappears on hover in the light theme.
7. `my-logs` reads `l.case.caseNumber` with no null check. The API always requires a case today, so only legacy rows would break it. Low.

---

## 4. Decisions still needed

| # | Decision | Recommendation |
|---|---|---|
| D1 | Merge matters + cases | As the plan says: one entity with a type. Matter's approval flow becomes optional per type, or is dropped. The cost is mostly UI and links. Data migration risk is UNKNOWN until staging row counts are checked. |
| D2 | Client approval defaults | New permission `approveClients`, default Partner + Admin Staff (same holders as task approval), plus an on/off setting. |
| D5 | Tasks screenshots | Still needed from the client. |
| **D8 (new)** | Employee default grants | Grant Employee `manageClients: OWN` and `manageCases: OWN` in the default template, so the §12 path works. The firm can still switch them off in Settings › Permissions. |
| **D9 (new)** | What "OWN" means for clients | Add "has a task assigned to me" to clients and cases, as the plan's AN-13 defines. Today it is "created by me, or my case". |
| **D10 (new)** | Version for Phase 0 | v0.11.0 was reserved for BUG-053 (task notes, migration-bearing). AN-02 also needs a migration, so Phase 0 fits v0.11.0 with BUG-053 folded in. |

---

## 5. Suggested Phase 0 order (revised)

1. **AN-01 + duplicate-check bug + D8.** Grant changes go in the seed template; on staging they are applied through Settings › Permissions, never by reseeding. Gate the Add button.
2. **AN-04 bug.** Swap Work Logs to `select-radix`, full width. This is the highest risk to billing and the smallest change.
3. **AN-03.** Move `personName` to `src/lib/` as one shared helper and apply it to the 6 places above.
4. **AN-05.** Error mapping, submit lock, labels, empty states, validation, autofill off.
5. **AN-13.** Scope picker in the matrix, plus the D9 rule.
6. **AN-02.** Client status + `approveClients`. Needs a migration, so staging backup and shadow diff first (needs `DATABASE_URL`).
7. **AN-14.** Create `docs/user-guide/` and write pages as each item lands.

Items 1–5 need **no schema change**.

---

## 6. Plan v4 checked against v0.10.2 (2026-12-02)

Plan v4 adds AN-15 (permissions screen and operating options), AN-16 (error messages in the UI language), D10, D11 and a status table. Code checked: `main` at `1afbc56` (v0.10.2), read-only. The AN-15 design file `permissions-screen-design.md` that the plan refers to was **not received**, so §6.3 checks the plan's summary only.

### 6.1 Corrections to the plan's status table

| Item | Plan v4 says | Actual |
|---|---|---|
| AN-05 | Not mentioned, to be reviewed | **Done in v0.10.2**, except the date box itself, which still uses the browser's format (the app adds a readable date line under it). |
| AN-04 | Done | Done, with three parts left: type-to-search inside the pickers; prefilling client and case when opened from a client or case page (waits for AN-07); and listing past logs on the same page. A "My previous logs" link opens a separate list instead. |
| AN-03 | Done | Done on every page staff use. Left: the Work Types list (`services/page.tsx:108`, admin only) shows the English name only. Department and role names use a ternary with no fallback (`matters/page.tsx:234,312`, `settings/permissions/page.tsx:190,233,240`); seed data always has both names, so this is low risk. |
| AN-13 | Done | Done. One gap from plan line 209: files on a case reached only through a task stay hidden (`file-access` still uses the owner/assignee rule). |
| AN-14 | Not mentioned | **Not started.** No `docs/user-guide/`. |
| AN-16 | New | **Partly done.** v0.10.2 added `apiErrorText` and `errors.*` keys on the Clients, Cases and Work Logs pages. Tasks (`tasks.*` codes), Files (`errorKey`) and Users (English-to-key map) each had their own mapping already. See §6.2. |

### 6.2 AN-16: what is left

- **Server.** 93 hard-coded `error: "…"` strings across 27 route files, mostly English sentences.
  - The four shared guards answer with English text:
    - `api-access.ts:9` and `api-permissions.ts:4`: `"Unauthorized"`;
    - `permissions.server.ts:16`: `"Forbidden"`;
    - `reports/route-guard.ts:44,77`: `"Forbidden — user out of scope"`.
  - Only the Tasks workflow (`TaskError(status, "tasks.*")`) and the v0.10.2 client and case routes return translatable codes.
- **Pages that still show server text or English literals:**
  - `matters/page.tsx:121,128,145`;
  - `services/page.tsx:70`;
  - `settings/permissions/page.tsx:71,134`.
- **Four different mappings coexist:** `apiErrorText`, `taskFetch`, `errorKey` (Files) and the Users English-to-key map. AN-16 should merge them into one.
- **Browser validation messages.** `required` inputs without `noValidate` on login, change password, files, matters, services, departments and users. The browser writes these messages in its own language, not the UI's.
- **No error-code coverage test yet.** The i18n parity check (489 keys) catches a key missing from one language. It does not check that every code a route can return has a key.
- **Recommendation: use i18n keys as the codes** (`errors.forbidden`, `clients.duplicate`), as Tasks and v0.10.2 already do, rather than a second set like `PERMISSION_DENIED`.
  - One list then serves both purposes, and the existing parity check covers translations.
  - A new unit test reads every `code`/`error` value from `src/app/api` and fails if it is not a key in both dictionaries.
- **Size:** M, as the plan says.

### 6.3 AN-15: what exists and what is new

**Already exists:**
- **The permissions page** (`settings/permissions/page.tsx`, 276 lines) has a tick per permission and, since v0.10.2, the scope picker.
- **Confirm before save.** The page has a confirm step, but it is generic: it does not list the changes.
- **Audit.** Every change writes an audit row (`permissions/matrix/route.ts:46`).
- **Lockout protection.** Partner rows are locked on, and System Admin keeps `managePermissions`, `manageUsers` and `systemSettings` locked on (`prisma/seed/policy.ts:44,57-59`). Attempts to change a locked row are logged (`matrix/route.ts:44`). So the plan's "the admin cannot lock themself out" is already true.

**New work:**
- An options registry, so that adding an option is one line:
  - per-role switches are permission keys in the existing `Permission`/`RolePermission` tables, grouped by section on the page;
  - new keys reach staging through the reference seed, which `npm run release` runs, so no schema change is needed;
  - whether Render runs `release` on each deploy is **UNKNOWN** (manual dashboard setting).
- Plain-language switches with sub-options.
- A readable summary per role.
- A list of changes in the confirm step.
- A check that refuses to switch off "without approval" when nobody active holds the matching approve permission.
- A "Firm options" tab:
  - `SystemFlag(key, value)` (`schema.prisma:582`) is already a key/value table, so firm options need no migration;
  - it starts with the case-number format.
- **BUG-074 is wider than recorded.** Matters hard-code `MTR-2026-` too (`api/matters/route.ts:15`), as well as cases (`api/cases/route.ts:15,18`). Both need the format setting before 1 January 2027.
- **Size:** L, as the plan says. It could be M without the per-role summary.

### 6.4 White-label gaps the plan names but does not assign

- **Firm name:**
  - in `layout.tsx:22` (page title);
  - in the logo alt text (`header.tsx:54`, `sidebar.tsx:47`);
  - as an `"AN"` avatar fallback (`header.tsx:157`);
  - in 5 lines each of `ar.ts`/`en.ts`, including the protected-site page;
  - and `public/logo.png` is a fixed file.
  - There is no firm-name or logo setting. **Suggest AN-17: firm identity from Settings** (name in both languages, logo, colours), stored in `SystemFlag` or a small settings table.
- **Task approvers are fixed in code.**
  - The check requires the Partner or Admin Staff role on top of `approveTasks` (`task-workflow.ts:15,29`), a v0.9.0 decision.
  - The plan's rule (approver = whoever holds the permission, any role) contradicts this for tasks.
  - AN-02 should not copy it.

### 6.5 Decisions needed

| # | Decision | Recommendation |
|---|---|---|
| D12 | Tick «إدارة العملاء» for Employee on staging now, before approval exists? The plan's own warning says v0.10.2 lets employees add clients with no approval. | Tick it for the firm's re-review; client approval follows in the next migration release. If the firm must not have unapproved clients even briefly, leave it off and say so in the re-review note. **Ahmad decides.** |
| D13 | Approval for cases before D1 is settled | Build one approval mechanism on `Client` and `Case`. Case is the likely survivor of the merge: tasks and hearings link only to Case, and work logs require it. If D1 picks Matter, the case half moves. |
| D14 | Task approver role rule | Keep it for tasks until AN-15 ships; then decide whether `approveTasks` alone decides, as the plan wants. Client and case approval use the permission only. |
| D15 | Error code format | i18n keys as codes (§6.2). |
| — | AN-15 design file | **Received** and saved as `docs/specs/permissions-screen-design.md`. Its §0 asks for a mapping table before any change. Conflict to settle there: its stage A includes numbered permission versions and action stamps (§13.1), which need new tables, so v0.11.0 would not be migration-free. |

### 6.6 Suggested release split

The plan puts AN-16, AN-15, AN-02 and task notes in v0.11.0. AN-02 and task notes need migrations (client status, case pending status, task notes), and staging migrations need a fresh dump and a shadow diff first. BUG-074 has a 1 January deadline. Splitting keeps the deadline item away from the migration risk:

| Release | Content | Schema change | Needs from Ahmad |
|---|---|---|---|
| **v0.11.0** | AN-16 (one error pipeline, coverage test, browser messages replaced); AN-15 (options registry, switches, change list, firm options tab); BUG-074 (case and matter number format in firm options); AN-14 start (`docs/user-guide/` with text for clients, work logs and admin, no screenshots until AN-17) | None (new permission keys through the reference seed; options in `SystemFlag`) | The design file; the number format (for example `{YEAR}-{SEQ}` with a firm prefix) |
| **v0.12.0** | AN-02 (one approval mechanism for clients and cases; "without approval" switches added to the AN-15 registry; email/phone duplicate warning that reveals nothing out of scope); BUG-053 (task notes) | Yes | `DATABASE_URL` access for the backup and shadow diff, or Ahmad runs them |
| later | AN-17 firm identity; Phase 1 after D1 | — | — |
