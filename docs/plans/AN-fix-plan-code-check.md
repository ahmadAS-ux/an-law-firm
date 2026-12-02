# AN fix plan — checked against the code

| | |
|---|---|
| **Plan checked** | `AN-LawFirm-Fix-Plan.md` v2, 2 Dec 2026 (client's 8 points + 4 employee screenshots) |
| **Code checked** | `main` at `5fb117e` (v0.10.1 + onboarding doc) |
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
