-- Undo for migration 20261203000000_v0110_permission_history (v0.11.0).
-- Use only if that migration failed part-way on staging, or v0.11.0 must be withdrawn. It removes only what the
-- migration added and returns the permission rows to the v0.10.3 shape. It touches no client, case, task, work-log
-- or user row. Safe to run more than once. After a FAILED migration, also run:
--   node node_modules/prisma/build/index.js migrate resolve --rolled-back 20261203000000_v0110_permission_history
-- Run from the Render service Shell, or locally with the staging DATABASE_URL in the process environment.
-- Tried on a local copy of the QA database on 2026-12-04 (docs/plans/v0110-progress.md).
-- The Arabic labels below must be read as UTF-8 whatever the console's code page (psql on Windows defaults otherwise).
SET client_encoding = 'UTF8';
BEGIN;

DROP TABLE IF EXISTS "ActionStamp";
DROP TABLE IF EXISTS "PermissionVersion";

-- The five split permissions (rows added by the migration or by the v0.11.0 reference seed).
DELETE FROM "RolePermission" WHERE "permissionId" IN (
  SELECT "id" FROM "Permission" WHERE "key" IN ('createClients', 'createCases', 'closeCases', 'deleteOwnTimeEntries', 'deleteOthersTimeEntries'));
DELETE FROM "Permission" WHERE "key" IN ('createClients', 'createCases', 'closeCases', 'deleteOwnTimeEntries', 'deleteOthersTimeEntries');

-- Labels as in v0.10.3.
UPDATE "Permission" SET "description" = 'Manage clients', "descriptionAr" = 'إدارة العملاء' WHERE "key" = 'manageClients';
UPDATE "Permission" SET "description" = 'Manage cases', "descriptionAr" = 'إدارة القضايا' WHERE "key" = 'manageCases';

-- approveTasks locked for every role again, as v0.10.3 expects (its reference seed re-asserts the template).
UPDATE "RolePermission" rp
SET "isLocked" = true, "lockedDirection" = CASE WHEN rp."granted" THEN 'ON' ELSE 'OFF' END
FROM "Permission" p
WHERE rp."permissionId" = p."id" AND p."key" = 'approveTasks';

COMMIT;
