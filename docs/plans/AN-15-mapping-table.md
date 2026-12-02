# AN-15 — mapping table: permissions design vs the current code

| | |
|---|---|
| **Design** | `docs/specs/permissions-screen-design.md` (v3, 2 Dec 2026) |
| **Code** | `main` at `81c5832` (v0.10.2 + AN-16) |
| **Method** | Read-only: seed template, permission tables, every API route and page that checks access, the Permissions page and its API. Nothing was run against a database. |
| **Status** | **Approved by Ahmad on 2026-12-03** ("Approve all"): the table and the recommended answers to D16–D24. D25 had no recommendation; the default kept is today's style (`AN-YYYY-NNNN` / `MTR-YYYY-NNNN`) as a stored firm option, year from the opening date, yearly restart — changeable from the firm options tab in v0.11.0. |

Key: ✅ exists · 🟡 partly · ❌ missing · ⚠️ conflicts with the design.

---

## 1. Summary

1. **The engine exists; the screen does not.** Permissions are already per role, stored in the database, read fresh on every request, scoped in the query, locked where needed, and audited on save (§9 of the design is mostly true today). What is missing is the design's screen: a role list, section cards with on/off switches, sub-options, a readable summary, and a review list of changes before save.
2. **11 of the 51 permissions on today's screen change nothing.** The server never checks them (billing, invoices, `managePermissions`, `viewClientConfidential`…). Design rule 13 says such switches must not be shown.
3. **About 20 places decide by role name, not permission** (for example the task approver must be Partner or Admin Staff, the Work Types page is System-Admin-only, Departments is Partner-only). The design's acceptance criteria allow role names only in the check function and the default templates.
4. **Several of the design's stage A options do not exist as behaviour yet:** approval for clients and cases (= AN-02), "without approval", closing a case as its own right, assigning tasks to others, task notes (BUG-053), deleting clients and cases, numbered permission versions and action stamps.
5. **Stage A needs a database migration.** Approval status, permission versions and action stamps all need new columns or tables. This overturns the split agreed earlier (v0.11.0 without migration). §5 proposes a new plan that still meets the 1 January deadline for case numbers.

---

## 2. Mapping by design section

### §2 Principles

| # | Principle | Today | Status |
|---|---|---|---|
| 1 | One question = one switch, plain words | One checkbox per permission, labelled with the database description ("Manage clients") | 🟡 |
| 2 | On always means "allowed" | True for every current key | ✅ |
| 3 | Sub-options only when the parent is on | Only the v0.10.2 scope picker appears under a ticked box | 🟡 |
| 4 | Least privilege by default; scoped rows start at "own" | New scoped ticks start at "own" (v0.10.2); a new role has no creation path | 🟡 |
| 5 | Roles, not individuals | True | ✅ |
| 6 | One source of truth; UI hides, server refuses | DB permissions + `permits()`; UI `can()` from the same snapshot. **But ~20 role-name checks** (§3, C6) | ⚠️ |
| 7 | No surprises: review before save | A generic "are you sure" step, no list of changes | 🟡 |
| 8 | Risky options marked | No marking | ❌ |
| 9 | Cannot lock yourself out | Partner rows locked on; System Admin rows all locked (`prisma/seed/policy.ts:225`) | ✅ (by locks, not by the "last role" rule) |
| 10 | Every change recorded | One audit row per save with before/after (`api/permissions/matrix/route.ts:46`) | ✅ |
| 11 | Screen drawn from the registry | Rows are drawn from the `Permission` table, grouped by category; a new row appears without editing the page | 🟡 (no parent, type, risk, basic/advanced) |
| 12 | Basic view by default, rest under "Advanced" | All rows always shown | ❌ |
| 13 | No switch before it works | 11 dead keys shown (C5) | ⚠️ |

### §3 Layout and §4 controls

| Design | Today | Status |
|---|---|---|
| Two tabs: role permissions / firm options | One page; the only firm-wide option (System Admin task context) sits on it, Partner-only by role name (`components/task-context-setting.tsx`) | ❌ |
| Role list with user counts; "new role" copies one | All six roles are columns of one matrix; no counts; no role creation API | ❌ |
| Section cards with "4 of 7 on" counters, collapsible | Rows grouped by category, not collapsible | 🟡 |
| Sticky save bar with change count + undo | Save button + inline confirm | 🟡 |
| Readable summary per role, search, basic/advanced, reset to template | None | ❌ |
| Mobile: role list becomes a dropdown | Matrix scrolls sideways | 🟡 |
| Controls: switch / two-three values / text (firm options only) | Checkbox / scope select (3 values) | 🟡 |
| Help line saying what on and off do | None (description only) | ❌ |

### §5 Role options — level A only

| Design row | Current key | Status / note |
|---|---|---|
| `clients.view` + `.scope` | `viewClients` (ALL / OWN_DEPARTMENT / OWN) | ✅ — three values, design has two (C2) |
| `clients.create` | `manageClients` (one key for add **and** edit) | 🟡 bundled (C1) |
| `clients.create.skip_approval` | — | ❌ needs AN-02 |
| `clients.update` | `manageClients` | 🟡 bundled |
| `clients.approve` | — | ❌ needs AN-02 |
| `clients.delete` ⚠ | — (no delete exists for clients) | ❌ (C9) |
| `cases.view` + `.scope` | `viewCases` | ✅ |
| `cases.create` / `cases.update` | `manageCases` | 🟡 bundled |
| `cases.create.skip_approval` | — (matters have their own approval flow; cases have none) | ❌ |
| `cases.close` | part of `manageCases`: **an Employee can close their own cases today** | ⚠️ design default for Employee is off (C8) |
| `cases.approve`, `cases.delete` ⚠ | — | ❌ |
| `tasks.view` + `.scope` | `viewTasks` | ✅ |
| `tasks.create` | `createTasks` | ✅ |
| `tasks.assign_others` | — (anyone who can create may assign any active user, `lib/task-input.ts`) | ❌ |
| `tasks.comment` | — (BUG-053, needs a table) | ❌ |
| `tasks.approve` | `approveTasks`: **locked for every role, plus a Partner/Admin Staff role check in code** (`lib/task-workflow.ts:15,29`) | ⚠️ (C3) |
| `worklogs.create` | `addTimeEntry` | ✅ |
| `worklogs.view.scope` | `viewOwnTimeEntries` + `viewOthersTimeEntries` (two keys) | 🟡 |
| `worklogs.update` | `editOwnTimeEntries` | ✅ |
| `worklogs.delete` ⚠ | part of `editOwnTimeEntries` (delete allowed to whoever may edit) | ⚠️ design: Employee may edit, not delete |
| `admin.users` | `manageUsers` | ✅ (pages also check role names) |
| `admin.permissions` ⚠ | `editPermissions` (+ `viewPermissions`; `managePermissions` is a dead duplicate) | ✅ |
| `admin.lists` | `manageWorkTypes`, `manageDepartments` | 🟡 Work Types page is gated by role System Admin (`services/page.tsx:86`); Departments by role Partner |
| `admin.office_options` | `systemSettings` (used only by report configuration) | 🟡 |

### §6 Firm options — level A only

| Design | Today | Status |
|---|---|---|
| Firm name in Arabic and English | Hard-coded in code and translation files | ❌ (AN-17) |
| Case-number format with live preview; yearly restart | `AN-2026-` and `MTR-2026-` hard-coded | ❌ **BUG-074, deadline 1 Jan 2027** |
| Work types list | Exists as its own page (`/services`) | ✅ (to be linked from the tab) |
| Notify approvers when something waits | Task approvers are always notified | 🟡 |
| Default UI language | Arabic default in code; each browser remembers its choice | 🟡 |
| Storage for firm options | `SystemFlag(key, value)` key/value table exists | ✅ no migration needed |

### §7 Behaviour

| Design | Today | Status |
|---|---|---|
| Creation asks one question: does the role hold `skip_approval`? | No client/case approval | ❌ (AN-02) |
| Approver = holder of `<entity>.approve` within their scope; no role names | Tasks: role check + permission (C3) | ⚠️ |
| Turning "without approval" on later does not approve pending items | — | ❌ (with AN-02) |
| Parent off hides and keeps children | — | ❌ |
| Block save when no role can approve | — | ❌ |
| Block removing permission management from the last/own role | Achieved by locks | ✅ |
| Extra confirm for risky options; warn with affected-user count when narrowing scope | — | ❌ |
| Changes collect, then a review list "role → option → from / to" | Collect ✅; list ❌ | 🟡 |
| Warn when leaving with unsaved changes | — | ❌ |
| Effect from the next request, no re-login | Permission snapshot is read per request | ✅ |
| Change log reachable from the screen | Audit log page exists (`/audit-log`, `viewAuditLog`), not linked; one row per save | 🟡 |

### §8 Registry and §9 server

| Design | Today | Status |
|---|---|---|
| One registry: key, group, type, parent, options, risk, defaults, basic/advanced | `Permission` table (key, category, descriptions) + `ROLE_MATRIX` template in `prisma/seed/policy.ts` | 🟡 |
| Labels and help in translation files, keyed by `key` | Labels in DB columns `description` / `descriptionAr` | ⚠️ (C7) |
| Saved values per role in the DB; registry gives the default only when none is saved | Reference seed creates missing rows from the template and never changes existing ones | ✅ |
| New option: existing firm keeps previous behaviour, new firm gets the conservative value, "new" badge | One template for both | ❌ (C11) |
| One check function `can(user, key, resource?)` | `permits()` + `requirePermission()` + scope helpers | ✅ |
| No role-name comparisons elsewhere | ~20 remain (C6) | ⚠️ |
| Scope applied in the query, including direct links | `lib/scope.ts`, verified by the v0.8 harness | ✅ |
| Server repeats the pre-save rules | Lock rules yes; approver rule no | 🟡 |
| Refusal is a translated sentence | Done in AN-16 | ✅ |

### §13 Change over time

| Design | Today | Status |
|---|---|---|
| 13.1 #1 Numbered permission versions (who, when, from/to, optional reason; never edited) | Audit row per save with before/after; no number, no reason, no restore | 🟡 |
| 13.1 #2–3 Stamp on important actions (user, role then, key used, version) and a readable line on the record | Records keep creator and time; tasks have a history; no permission stamp | ❌ needs a migration |
| 13.1 #4 No retroactive effect | True today (nothing re-evaluates old records) | ✅ |
| 13.1 #5 Read-only view of a past version, compare, restore | — | ❌ |
| Role changes recorded with date | User actions are audited as `USER_<action>`; whether the old role is stored is **UNKNOWN** | 🟡 |
| 13.2 #1 Reject a client that already has cases/time | — | ❌ (AN-02) |
| 13.2 #2 Nobody approves what they created | **No such rule for tasks** (`decideTask`): a Partner can approve a task they created | ⚠️ |
| 13.2 #3 Editing a client after approval sends it back to pending | — | ❌ (AN-02) |
| 13.2 #4 Delete = reversible archive, blocked when work logs exist | No client/case delete at all; tasks/files soft-delete; approved work logs cannot be deleted | 🟡 |
| 13.2 #5 Two admins: save rejected if the version changed | Last write wins per row | ❌ |
| 13.2 #6 Permission withdrawn mid-form: clear message, form kept | Done and browser-verified in AN-16 | ✅ |
| 13.2 #7 New option defaults | One template (see §8) | ❌ |
| 13.2 #8 Change log append-only | Audit API is read-only; no update/delete path in code | ✅ |

---

## 3. Conflicts and what I recommend

| # | Conflict | Recommendation |
|---|---|---|
| C1 | Design keys (`clients.create`, `clients.update`…) vs bundled keys (`manageClients`) | Keep the existing keys as storage. The registry names rows the design's way and maps them to keys. Split a bundled key **only** where level A needs different behaviour: `manageClients` → create + update; `manageCases` → create + update + close; `editOwnTimeEntries` → update + delete. A split key copies the old key's current value, so nothing changes for A&N on deploy (§13.2 #7). |
| C2 | Design scopes: own / all. Code: own / own department / all | Keep all three. Department Managers use "own department" today; removing it would widen or narrow their access. |
| C3 | Task approvers fixed in code (Partner, Admin Staff) and `approveTasks` locked for every role | Remove the role check; approver = holder of `approveTasks` with scope "all". Keep the Partner row locked on. Unlock the row for the other roles. This reverses a v0.9 security decision, so **Ahmad decides** (D19). |
| C4 | Design stage A includes approval, versions and stamps (migration) vs agreed "no migration in v0.11.0" | New release plan in §5. |
| C5 | 11 keys shown that change nothing | Hide them from the screen; keep the rows in the database. |
| C6 | ~20 role-name checks (`task-workflow.ts`, `route-permissions.ts`, `settings/layout.tsx`, `settings/departments`, `services` RoleGuard, `hr-reports`, `users` API, `task-context`, `api-access.ts`…) | Replace each with the matching permission, one by one, with tests. Two are data rules rather than access (System Admin task context, System Admin audit redaction); keep those as named exceptions in the check function's file. |
| C7 | Labels live in the database, design wants translation files | Move labels and help lines to `ar.ts`/`en.ts` (`perm.<key>.label`, `.help`); keep the DB text as a fallback. The AN-16 refusal message then uses the same labels. |
| C8 | Employees can close their own cases today; design default is off | With the C1 split: new firms get "close" off for Employee. For A&N's live database, keep today's behaviour unless Ahmad says to switch it off (D22). |
| C9 | Design level A has delete for clients and cases; no delete exists | Do not show those switches in stage A (rule 13). Build "delete = archive, blocked when work logs exist" later as its own item. |
| C10 | Matters have their own approval flow (D1 still open) | Build the generic approval on Clients and Cases only. If D1 merges matters into cases, the matter flow is retired then. |
| C11 | One template for new and existing firms | Two defaults per new option in the registry: `existingFirm` (previous behaviour) and `newFirm` (conservative). |

---

## 4. Decisions for Ahmad

Each has a recommended answer; "approve all recommendations" is a valid reply.

| # | Decision | Recommendation |
|---|---|---|
| D16 | Release plan | See §5: v0.10.3 = case-number format alone (before 1 Jan, no migration); v0.11.0 = stage A1; v0.12.0 = stage A2 (approval, with migration). |
| D17 | Keys | C1: keep keys, split only the three bundles, copy current values. |
| D18 | Scope values | C2: keep three. |
| D19 | Task approvers | C3: permission decides, role check removed, Partner row stays locked. |
| D20 | Self-approval | Add "nobody approves what they created" to tasks now, and build it into the client/case approval. |
| D21 | Delete switches | C9: hidden in stage A. |
| D22 | Employee closing cases on A&N's live data | Keep it on for now (today's behaviour); the firm can switch it off on the new screen. |
| D23 | Dead keys | C5: hide. |
| D24 | Labels | C7: translation files. |
| D25 | Case-number format (BUG-074) | Needs your choice, e.g. `AN-2027-0001` (prefix from firm options, year from the opening date, sequence restarts yearly) or `2027/0001`. Existing numbers never change. |

---

## 5. Proposed plan (replaces the earlier v0.11.0 / v0.12.0 split)

| Release | Content | Migration | Needs |
|---|---|---|---|
| **v0.10.3** (before 1 Jan) | BUG-074: case and matter number format in a firm option (`SystemFlag`), year from the opening date, yearly restart, existing numbers untouched, no duplicates across formats | No | D25 |
| **v0.11.0 = stage A1** | Registry; new screen (role list, section cards, switches, sub-options, review list of changes, sticky save bar, leave-page warning); firm-options tab (numbering moves in; System Admin task context moves in); dead keys hidden; key splits (C1); role-name checks replaced (C6); task approver by permission (C3) and no self-approval (D20); concurrent-save version check; numbered permission versions with reason, read-only view of past versions; stamps on the actions that exist today (task approve/reject, case close, work-log delete); labels to translation files; user-guide page `06-admin` | **Yes**: version and stamp tables | Staging backup + shadow diff (`DATABASE_URL`, or Ahmad runs them) |
| **v0.12.0 = stage A2** | AN-02 approval for clients and cases with `skip_approval` switches added to the registry (one line each); `approve` switches; "block save when nobody can approve"; reject/edit-after-approval rules (13.2 #1, #3); stamps on create-without-approval and approve/reject; task notes (BUG-053, `tasks.comment`) | Yes | Same |
| later (design stages B–E) | Readable summary, risk badges, search, basic/advanced, reset to template, restore/compare versions, roles created from the screen, level B options, firm identity (AN-17) | — | — |

Why this order: A1 makes the screen and the history exist before approvals start, so every approval decision is stamped from its first day (design §13.1, "history cannot be rebuilt later"). A2 then adds approval switches that work on the day they appear (rule 13). BUG-074 goes first because of its date.

**Size (rough):** v0.10.3 S; A1 L (the largest piece is the screen and the role-name clean-up); A2 M–L.

---

**Approved 2026-12-03.** Next: v0.10.3 (BUG-074), then v0.11.0 stage A1 (needs the staging backup and shadow diff before its migration).
