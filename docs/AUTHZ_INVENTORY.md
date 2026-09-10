# Authorization inventory — v0.8.0

Every business route uses DB permissions through access/requirePermission, file policies, or the report scope guard. Authentication/login/password-change/me/logout are self-bound credential flows, not permission-admin operations; uploads-denied and retired picker always return 404. Request-local AsyncLocalStorage caches snapshots; no cross-request cache. Scoped collection authorization is followed by resource predicates. All nested legal relations are filtered before JSON responses; raw report scope is checked against the actual requested scope.

| Route | Methods | DB policy / boundary |
|---|---|---|
| src/app/api/audit-log/route.ts | GET | viewAuditLog |
| src/app/api/auth/change-password/route.ts | POST | self-bound account flow / unconditional denial; see route |
| src/app/api/auth/login/route.ts | POST, DELETE | self-bound account flow / unconditional denial; see route |
| src/app/api/auth/logout-all/route.ts | POST | self-bound account flow / unconditional denial; see route |
| src/app/api/auth/me/route.ts | GET | self-bound account flow / unconditional denial; see route |
| src/app/api/auth/users/route.ts | GET | self-bound account flow / unconditional denial; see route |
| src/app/api/cases/route.ts | GET, POST | viewCases, viewClients, manageCases, viewAssignableUsers |
| src/app/api/cases/[id]/route.ts | GET, PUT | viewCases, manageCases, viewAssignableUsers |
| src/app/api/clients/route.ts | GET, POST | viewClients, manageClients |
| src/app/api/clients/[id]/route.ts | GET, PUT | viewClients, manageClients |
| src/app/api/conflict-check/route.ts | POST | runConflictChecks |
| src/app/api/dashboard/summary/route.ts | GET | viewDashboard |
| src/app/api/departments/route.ts | GET, POST | viewDepartments, manageDepartments |
| src/app/api/departments/[id]/route.ts | PATCH, DELETE | manageDepartments |
| src/app/api/files/route.ts | GET, POST | viewFiles, uploadFiles, viewFiles + visible case scope |
| src/app/api/files/[id]/download/route.ts | GET | viewFiles + visible case scope |
| src/app/api/files/[id]/route.ts | GET, DELETE | viewFiles + visible case scope, deleteFiles |
| src/app/api/health/route.ts | GET | viewDashboard |
| src/app/api/matters/route.ts | GET, POST | viewMatterContent, createMatter |
| src/app/api/matters/[id]/route.ts | GET, PATCH, DELETE | viewMatterContent, editApprovedMatter, approveMatter, deleteMatter |
| src/app/api/notifications/route.ts | GET, PATCH | viewNotifications |
| src/app/api/permissions/matrix/route.ts | GET, PATCH | viewPermissions, editPermissions |
| src/app/api/permissions/task-context/route.ts | GET, PATCH | viewTasks, editPermissions |
| src/app/api/reports/config/route.ts | GET, PATCH | viewWorkTypes, systemSettings |
| src/app/api/reports/performance/drilldown/route.ts | GET | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/reports/performance/export/route.ts | POST | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/reports/performance/route.ts | GET | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/reports/route.ts | GET | self-bound account flow / unconditional denial; see route |
| src/app/api/reports/utilization/drilldown/route.ts | GET | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/reports/utilization/export/route.ts | POST | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/reports/utilization/route.ts | GET | viewOwnReports, viewDepartmentReports, viewAllReports |
| src/app/api/tasks/context/route.ts | GET | createTasks |
| src/app/api/tasks/route.ts | GET, POST | viewTasks, createTasks |
| src/app/api/tasks/[id]/route.ts | GET, PATCH | viewTasks, editTasks |
| src/app/api/uploads-denied/route.ts |  | self-bound account flow / unconditional denial; see route |
| src/app/api/users/assignable/route.ts | GET | viewAssignableUsers |
| src/app/api/users/route.ts | GET, POST, PUT | manageUsers |
| src/app/api/work-logs/route.ts | GET, POST | viewOwnTimeEntries, approveTimeEntries, addTimeEntry |
| src/app/api/work-logs/[id]/route.ts | PATCH, DELETE | number, editOwnTimeEntries |
| src/app/api/work-types/route.ts | GET, POST, PUT | viewWorkTypes, manageWorkTypes |

No server business route imports the legacy matrix or reads User.role. Legacy column filtering is retained only in reference-seed backfill; source stubs retain no legacy authority. HTTP evidence: docs/verification/v080-http.log; six-role group results include data partition and nested-leak assertions.

## v0.9.0 task API additions

| Route | Methods | DB key / predicate |
|---|---|---|
| /api/tasks | GET / POST | viewTasks scoped / createTasks |
| /api/tasks/[id] | GET / PATCH / DELETE | viewTasks / editTasks / deleteTasks, scoped and non-deleted |
| /api/tasks/[id]/approve | POST | approveTasks AND Partner/Admin Staff |
| /api/tasks/[id]/reject | POST | approveTasks AND Partner/Admin Staff |
| /api/tasks/[id]/change-requests | GET | viewTasks scoped and non-deleted |
| /api/tasks/approvals | GET | approveTasks AND Partner/Admin Staff |
| /api/tasks/change-requests/[id]/approve | POST | approveTasks AND Partner/Admin Staff |
| /api/tasks/change-requests/[id]/reject | POST | approveTasks AND Partner/Admin Staff |
| /api/tasks/change-requests/[id]/withdraw | POST | editTasks scoped AND request owner |

All are force-dynamic and use request-cached DB permissions. TaskChangeRequest JSON contains governed values only; hidden case titles are never resolved in a caller's diff/selector. Task deletion retains all history and hides linked notifications. Reports and dashboard task queries explicitly exclude deletedAt.
