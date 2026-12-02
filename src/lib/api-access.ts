import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "./auth";
import { getPermissionSnapshot, requirePermission } from "./permissions.server";
import { prisma } from "./prisma";
import { caseScope, clientScope, matterScope, taskScope, workScope } from "./scope";
export const identitySelect = { id: true, name: true, nameAr: true, departmentId: true, isActive: true } as const;
export async function access(key: string) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "errors.sessionExpired" }, { status: 401 });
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
type Kind = "cases" | "clients" | "matters" | "tasks" | "workLogs";
type Visible = Record<Kind, Set<string>>;
const LIST_KINDS = new Set<string>(["cases", "clients", "matters", "tasks", "workLogs"]);
const SINGLE_KINDS: Record<string, Kind> = { case: "cases", client: "clients", matter: "matters" };
// Collects every related-record id in a response so visibility is checked with one scoped query per kind
// instead of one query per row (v0.10.0: a 200-task list issued ~300 queries). Predicates are unchanged.
function collectIds(value: unknown, acc: Visible, seen = new Set<object>()) {
  if (!value || typeof value !== "object" || value instanceof Date || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) { for (const v of value) collectIds(v, acc, seen); return; }
  for (const [key, item] of Object.entries(value)) {
    if (Array.isArray(item) && LIST_KINDS.has(key)) for (const row of item) if (row && typeof row === "object" && "id" in row) acc[key as Kind].add(String((row as { id: unknown }).id));
    if (item && typeof item === "object" && !Array.isArray(item) && "id" in item && key in SINGLE_KINDS) acc[SINGLE_KINDS[key]].add(String((item as { id: unknown }).id));
    collectIds(item, acc, seen);
  }
}
async function visibleIds(user: SessionUser, acc: Visible): Promise<Visible> {
  const snapshot = await getPermissionSnapshot(user.id);
  const pick = async (kind: Kind, run: (ids: string[]) => Promise<{ id: string }[]>) => new Set(acc[kind].size ? (await run(Array.from(acc[kind]))).map((r) => r.id) : []);
  const [cases, clients, matters, tasks, workLogs] = await Promise.all([
    pick("cases", (ids) => prisma.case.findMany({ where: { AND: [{ id: { in: ids } }, caseScope(user, snapshot.keys.viewCases)] }, select: { id: true } })),
    pick("clients", (ids) => prisma.client.findMany({ where: { AND: [{ id: { in: ids } }, clientScope(user, snapshot.keys.viewClients)] }, select: { id: true } })),
    pick("matters", (ids) => prisma.matter.findMany({ where: { AND: [{ id: { in: ids } }, matterScope(user, snapshot.keys.viewMatterContent)] }, select: { id: true } })),
    pick("tasks", (ids) => prisma.task.findMany({ where: { AND: [{ id: { in: ids } }, taskScope(user, snapshot.keys.viewTasks)] }, select: { id: true } })),
    pick("workLogs", (ids) => prisma.workLog.findMany({ where: { AND: [{ id: { in: ids } }, workScope(user, snapshot.keys.viewOthersTimeEntries?.granted ? snapshot.keys.viewOthersTimeEntries : snapshot.keys.viewOwnTimeEntries)] }, select: { id: true } })),
  ]);
  return { cases, clients, matters, tasks, workLogs };
}
export async function sanitize(value: unknown, user: SessionUser, visible?: Visible): Promise<unknown> {
  if (value === null || value === undefined || value instanceof Date || typeof value !== "object") return value;
  if (!visible) {
    const acc: Visible = { cases: new Set(), clients: new Set(), matters: new Set(), tasks: new Set(), workLogs: new Set() };
    collectIds(value, acc);
    visible = await visibleIds(user, acc);
  }
  const known = visible;
  if (Array.isArray(value)) return Promise.all(value.map(v => sanitize(v, user, known)));
  const snapshot = await getPermissionSnapshot(user.id);
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (["passwordHash", "failedLoginCount", "lockedUntil", "sessionVersion", "role", "storageKey", "url"].includes(key)) continue;
    if (Array.isArray(item) && ["cases", "clients", "matters", "tasks", "workLogs", "files"].includes(key)) {
      const rows = [];
      for (const row of item) {
        if (!row || typeof row !== "object" || !("id" in row)) continue;
        const id = String(row.id);
        if (key === "files") { const { canReadFile } = await import("./file-access"); const file = await prisma.file.findUnique({ where: { id } }); if (!file || !await canReadFile(user, file)) continue; }
        else if (!known[key as Kind].has(id)) continue;
        rows.push(await sanitize(row, user, known));
      }
      output[key] = rows;
      continue;
    }
    if (item && typeof item === "object" && !Array.isArray(item) && "id" in item && key in SINGLE_KINDS && !known[SINGLE_KINDS[key]].has(String(item.id))) { output[key] = null; continue; }
    if(key==="details" && "entityType" in value && snapshot.roleName==="SYSTEM_ADMIN" && !["User","RolePermission","SystemFlag"].includes(String(value.entityType))){output[key]=null;continue;}
    output[key] = await sanitize(item, user, known);
  }
  return output;
}
export async function safeJson(value: unknown, init?: ResponseInit) {
  const user = await getCurrentUser({ allowPasswordChange: true });
  return NextResponse.json(user ? await sanitize(value, user) : value, init);
}
