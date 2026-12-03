-- CreateTable
CREATE TABLE "PermissionVersion" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'CHANGE',
    "actorId" TEXT,
    "reason" TEXT,
    "changes" JSONB NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PermissionVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionStamp" (
    "id" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleName" TEXT NOT NULL,
    "permissionKey" TEXT NOT NULL,
    "permissionVersion" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionStamp_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PermissionVersion_number_key" ON "PermissionVersion"("number");

-- CreateIndex
CREATE INDEX "ActionStamp_entityType_entityId_idx" ON "ActionStamp"("entityType", "entityId");

-- AddForeignKey
ALTER TABLE "PermissionVersion" ADD CONSTRAINT "PermissionVersion_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionStamp" ADD CONSTRAINT "ActionStamp_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── v0.11.0 data steps (permissions design, AN-15 mapping table C1 and C3) ──
-- Split keys. On a database that already has roles, each new key copies the values of the key it splits,
-- so no role gains or loses anything on deploy (design §13.2 #7). On an empty database these statements copy
-- nothing and the reference seed creates the rows from the template.
INSERT INTO "Permission" ("id", "key", "category", "description", "descriptionAr", "createdAt")
SELECT 'v0110_' || v.key, v.key, v.category, v.description, v.description_ar, CURRENT_TIMESTAMP
FROM (VALUES
  ('createClients', 'access', 'Add clients', 'إضافة العملاء'),
  ('createCases', 'access', 'Add cases', 'إضافة القضايا'),
  ('closeCases', 'access', 'Close and reopen cases', 'إغلاق القضايا وإعادة فتحها'),
  ('deleteOwnTimeEntries', 'time', 'Delete own time entries', 'حذف سجلات عمله'),
  ('deleteOthersTimeEntries', 'time', 'Delete others time entries', 'حذف سجلات عمل الآخرين')
) AS v(key, category, description, description_ar)
WHERE EXISTS (SELECT 1 FROM "Permission")
  AND NOT EXISTS (SELECT 1 FROM "Permission" p WHERE p."key" = v.key);

INSERT INTO "RolePermission" ("id", "roleId", "permissionId", "granted", "scope", "isLocked", "lockedDirection", "updatedAt")
SELECT 'v0110_' || np."key" || '_' || rp."roleId", rp."roleId", np."id", rp."granted", rp."scope", rp."isLocked", rp."lockedDirection", CURRENT_TIMESTAMP
FROM (VALUES
  ('createClients', 'manageClients'),
  ('createCases', 'manageCases'),
  ('closeCases', 'manageCases'),
  ('deleteOwnTimeEntries', 'editOwnTimeEntries'),
  ('deleteOthersTimeEntries', 'editOthersTimeEntries')
) AS s(new_key, old_key)
JOIN "Permission" op ON op."key" = s.old_key
JOIN "Permission" np ON np."key" = s.new_key
JOIN "RolePermission" rp ON rp."permissionId" = op."id"
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- The bundled keys now mean "edit" only.
UPDATE "Permission" SET "description" = 'Edit clients', "descriptionAr" = 'تعديل العملاء' WHERE "key" = 'manageClients';
UPDATE "Permission" SET "description" = 'Edit cases', "descriptionAr" = 'تعديل القضايا' WHERE "key" = 'manageCases';

-- Task approvers are decided by the permission, not by role names (D19). Only the Partner row stays locked on.
UPDATE "RolePermission" rp SET "isLocked" = false, "lockedDirection" = NULL
FROM "Permission" p, "Role" r
WHERE rp."permissionId" = p."id" AND rp."roleId" = r."id" AND p."key" = 'approveTasks' AND r."name" <> 'PARTNER';
