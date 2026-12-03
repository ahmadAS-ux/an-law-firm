import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api-permissions";
import { hasPermissionDb } from "@/lib/permissions.server";
import { brokenSaveRule, buildSnapshot, currentPermissionVersion, type VersionChange } from "@/lib/permission-versions";


export const dynamic = "force-dynamic";

async function handleGET() {
  const gate = await access("viewPermissions"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;

  const version = await currentPermissionVersion();
  const [roles, permissions, rolePermissions, counts] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.permission.findMany({ orderBy: [{ category: "asc" }, { key: "asc" }] }),
    prisma.rolePermission.findMany(),
    prisma.user.groupBy({ by: ["roleId"], where: { isActive: true, deletedAt: null }, _count: { _all: true } }),
  ]);
  const userCounts = Object.fromEntries(counts.filter((c) => c.roleId).map((c) => [c.roleId as string, c._count._all]));

  return safeJson({ roles, permissions, rolePermissions, userCounts, version });
}

type Update = { roleId: string; permissionId: string; granted: boolean; scope: string };
const validUpdate = (u: unknown): u is Update => {
  const x = u as Update;
  return !!x && typeof x.roleId === "string" && typeof x.permissionId === "string" && typeof x.granted === "boolean" && ["ALL", "OWN", "OWN_DEPARTMENT"].includes(x.scope);
};

async function handlePATCH(request: NextRequest) {
  const gate = await access("editPermissions"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;
  const user = userOrErr;

  const canEdit = await hasPermissionDb(user.id, "editPermissions");
  if (!canEdit) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }

  // v0.11.0: { baseVersion, reason, changes } from the screen. A bare array (older clients and test harnesses)
  // is still accepted; it skips only the stale-version check.
  const body: unknown = await request.json().catch(() => null);
  const envelope = body && typeof body === "object" && !Array.isArray(body) ? (body as { baseVersion?: unknown; reason?: unknown; changes?: unknown }) : null;
  const changes = Array.isArray(body) ? body : envelope?.changes;
  const baseVersion = envelope?.baseVersion;
  const reason = typeof envelope?.reason === "string" ? envelope.reason.trim().slice(0, 500) : "";
  if (!Array.isArray(changes) || changes.length > 500 || !changes.every(validUpdate) || (envelope && typeof baseVersion !== "number")) {
    return safeJson({ error: "perm.invalidUpdate" }, { status: 400 });
  }
  const actorRole = gate.snapshot.roleName;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const current = await currentPermissionVersion(tx);
      if (typeof baseVersion === "number" && baseVersion !== current) return { status: 409, body: { error: "perm.staleVersion", version: current } };
      const before = await tx.rolePermission.findMany({ where: { OR: changes.map((u) => ({ roleId: u.roleId, permissionId: u.permissionId })) }, include: { role: { select: { name: true } }, permission: { select: { key: true } } } });
      if (changes.some((u) => !before.some((r) => r.roleId === u.roleId && r.permissionId === u.permissionId))) return { status: 400, body: { error: "perm.invalidUpdate" } };
      const real = changes.filter((u) => { const r = before.find((b) => b.roleId === u.roleId && b.permissionId === u.permissionId)!; return r.granted !== u.granted || r.scope !== u.scope; });
      if (before.some((r) => r.isLocked && real.some((u) => u.roleId === r.roleId && u.permissionId === r.permissionId))) {
        await tx.auditLog.create({ data: { userId: user.id, action: "PERMISSION_LOCK_VIOLATION", entityType: "RolePermission", entityId: "matrix", category: "PERMISSION", details: JSON.stringify({ changes }) } });
        return { status: 409, body: { error: "perm.updateRejected" } };
      }
      if (!real.length) return { status: 200, body: { ok: true, version: current } };
      for (const u of real) {
        const result = await tx.rolePermission.updateMany({ where: { roleId: u.roleId, permissionId: u.permissionId, isLocked: false }, data: { granted: u.granted, scope: u.scope } });
        if (result.count !== 1) throw new Error("Policy changed concurrently");
      }
      const snapshot = await buildSnapshot(tx);
      const counts = await tx.user.groupBy({ by: ["roleId"], where: { isActive: true, deletedAt: null }, _count: { _all: true } });
      const roles = await tx.role.findMany({ select: { id: true, name: true } });
      const withUsers = new Set(roles.filter((r) => counts.some((c) => c.roleId === r.id && c._count._all > 0)).map((r) => r.name));
      const broken = brokenSaveRule(snapshot, actorRole, withUsers);
      if (broken) throw new SaveRuleError(broken);
      const versionChanges: VersionChange[] = real.map((u) => {
        const r = before.find((b) => b.roleId === u.roleId && b.permissionId === u.permissionId)!;
        return { role: r.role.name, permission: r.permission.key, from: { granted: r.granted, scope: r.scope }, to: { granted: u.granted, scope: u.scope } };
      });
      const number = current + 1;
      await tx.permissionVersion.create({ data: { number, kind: "CHANGE", actorId: user.id, reason: reason || null, changes: versionChanges as unknown as Prisma.InputJsonArray, snapshot: snapshot as Prisma.InputJsonObject } });
      await tx.auditLog.create({ data: { userId: user.id, action: "UPDATE", entityType: "RolePermission", entityId: "matrix", category: "PERMISSION", details: JSON.stringify({ version: number, reason: reason || null, changes: versionChanges }) } });
      return { status: 200, body: { ok: true, version: number } };
    }, { isolationLevel: "Serializable" });
    return safeJson(outcome.body, { status: outcome.status });
  } catch (e) {
    if (e instanceof SaveRuleError) return safeJson({ error: e.message }, { status: 409 });
    // Two people saving at once: the second save conflicts (serialization or version number) and must reload.
    if (e instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(e.code)) return safeJson({ error: "perm.staleVersion" }, { status: 409 });
    if (e instanceof Error && e.message === "Policy changed concurrently") return safeJson({ error: "perm.staleVersion" }, { status: 409 });
    throw e;
  }
}

class SaveRuleError extends Error {}

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
