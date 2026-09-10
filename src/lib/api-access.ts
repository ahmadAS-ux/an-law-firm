import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "./auth";
import { getPermissionSnapshot, requirePermission } from "./permissions.server";
import { prisma } from "./prisma";
import { caseScope, clientScope, matterScope, taskScope, workScope } from "./scope";
export const identitySelect = { id: true, name: true, nameAr: true, departmentId: true, isActive: true } as const;
export async function access(key: string) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  // A collection grant authorizes only the actor's partition; callers must apply scope predicates.
  const error = await requirePermission(user, key, { ownerId: user.id, departmentId: user.departmentId });
  if (error) return error;
  return { user, snapshot: await getPermissionSnapshot(user.id), key };
}
export async function visibleCase(user: SessionUser, id: string, key = "viewCases") {
  return prisma.case.findFirst({ where: { AND: [{ id }, caseScope(user, (await getPermissionSnapshot(user.id)).keys[key])] } });
}
export async function visibleClient(user: SessionUser, id: string, key = "viewClients") {
  return prisma.client.findFirst({ where: { AND: [{ id }, clientScope(user, (await getPermissionSnapshot(user.id)).keys[key])] } });
}
export async function sanitize(value: unknown, user: SessionUser): Promise<unknown> {
  if (value === null || value === undefined || value instanceof Date || typeof value !== "object") return value;
  if (Array.isArray(value)) return Promise.all(value.map(v => sanitize(v, user)));
  const snapshot = await getPermissionSnapshot(user.id);
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (["passwordHash", "failedLoginCount", "lockedUntil", "sessionVersion", "role", "storageKey", "url"].includes(key)) continue;
    if (Array.isArray(item) && ["cases", "clients", "matters", "tasks", "workLogs", "files"].includes(key)) {
      const visible = [];
      for (const row of item) {
        if (!row || typeof row !== "object" || !("id" in row)) continue;
        const id = String(row.id);
        if (key === "cases" && !await visibleCase(user, id)) continue;
        if (key === "clients" && !await visibleClient(user, id)) continue;
        if (key === "matters" && !await prisma.matter.findFirst({ where: { AND: [{ id }, matterScope(user, snapshot.keys.viewMatterContent)] } })) continue;
        if (key === "tasks" && !await prisma.task.findFirst({ where: { AND: [{ id }, taskScope(user, snapshot.keys.viewTasks)] } })) continue;
        if (key === "workLogs" && !await prisma.workLog.findFirst({ where: { AND: [{ id }, workScope(user, snapshot.keys.viewOthersTimeEntries?.granted ? snapshot.keys.viewOthersTimeEntries : snapshot.keys.viewOwnTimeEntries)] } })) continue;
        if (key === "files") { const { canReadFile } = await import("./file-access"); const file = await prisma.file.findUnique({ where: { id } }); if (!file || !await canReadFile(user, file)) continue; }
        visible.push(await sanitize(row, user));
      }
      output[key] = visible;
      continue;
    }
    if (item && typeof item === "object" && !Array.isArray(item) && "id" in item) {
      const id = String(item.id);
      if (key === "case" && !await visibleCase(user, id)) { output[key] = null; continue; }
      if (key === "client" && !await visibleClient(user, id)) { output[key] = null; continue; }
      if (key === "matter" && !await prisma.matter.findFirst({ where: { AND: [{ id }, matterScope(user, snapshot.keys.viewMatterContent)] } })) { output[key] = null; continue; }
    }
    if(key==="details" && "entityType" in value && snapshot.roleName==="SYSTEM_ADMIN" && !["User","RolePermission","SystemFlag"].includes(String(value.entityType))){output[key]=null;continue;}
    output[key] = await sanitize(item, user);
  }
  return output;
}
export async function safeJson(value: unknown, init?: ResponseInit) {
  const user = await getCurrentUser({ allowPasswordChange: true });
  return NextResponse.json(user ? await sanitize(value, user) : value, init);
}
