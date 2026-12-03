// v0.11.0 (permissions design §13.1): numbered permission versions and action stamps.
// Versions and stamps are append-only: this file only ever creates rows.
import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type Db = Prisma.TransactionClient | PrismaClient;
export type Grant = { granted: boolean; scope: string };
export type PermissionSnapshot = Record<string, Record<string, Grant>>;
export type VersionChange = { role: string; permission: string; from: Grant; to: Grant };

/** Every role's grants, keyed by role name then permission key. */
export async function buildSnapshot(db: Db): Promise<PermissionSnapshot> {
  const rows = await db.rolePermission.findMany({ select: { granted: true, scope: true, role: { select: { name: true } }, permission: { select: { key: true } } } });
  const snapshot: PermissionSnapshot = {};
  for (const r of rows) {
    if (!snapshot[r.role.name]) snapshot[r.role.name] = {};
    snapshot[r.role.name][r.permission.key] = { granted: r.granted, scope: r.scope };
  }
  return snapshot;
}

/**
 * The version in force. The first call on a database without versions records version 1 ("BASELINE") from the
 * grants as they are, so every later stamp and change has a number to point to.
 */
export async function currentPermissionVersion(db: Db = prisma): Promise<number> {
  const latest = await db.permissionVersion.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
  if (latest) return latest.number;
  await db.permissionVersion.create({ data: { number: 1, kind: "BASELINE", changes: [], snapshot: (await buildSnapshot(db)) as Prisma.InputJsonObject } });
  return 1;
}

/** Records the evidence of an important action (design §13.1 #2): who, their role then, the key, the version. */
export async function stampAction(db: Db, a: { entityType: string; entityId: string; action: string; userId: string; roleName: string; permissionKey: string }) {
  return db.actionStamp.create({ data: { ...a, permissionVersion: await currentPermissionVersion(db) } });
}

export async function stampsFor(entityType: string, entityIds: string[]) {
  if (!entityIds.length) return [];
  return prisma.actionStamp.findMany({
    where: { entityType, entityId: { in: entityIds } },
    orderBy: { createdAt: "asc" },
    select: { entityId: true, action: true, roleName: true, permissionKey: true, permissionVersion: true, createdAt: true, user: { select: { id: true, name: true, nameAr: true } } },
  });
}

/** Holders of a key among active users, by role. `allScope` limits to grants with scope ALL. */
export function rolesHolding(snapshot: PermissionSnapshot, key: string, allScope = false): string[] {
  return Object.entries(snapshot).filter(([, keys]) => keys[key]?.granted && (!allScope || keys[key].scope === "ALL")).map(([role]) => role);
}

/**
 * Save rules checked against the grants AFTER a change (design §7): the person saving keeps permission management,
 * at least one active user can still manage permissions, and at least one active user can still approve tasks.
 * Returns an i18n key when a rule is broken.
 */
export function brokenSaveRule(snapshot: PermissionSnapshot, actorRole: string, rolesWithActiveUsers: Set<string>): string | null {
  if (!snapshot[actorRole]?.editPermissions?.granted) return "perm.selfLockout";
  if (!rolesHolding(snapshot, "editPermissions").some((r) => rolesWithActiveUsers.has(r))) return "perm.selfLockout";
  if (!rolesHolding(snapshot, "approveTasks", true).some((r) => rolesWithActiveUsers.has(r))) return "perm.noApprover";
  return null;
}
