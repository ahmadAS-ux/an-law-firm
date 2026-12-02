import type { Prisma } from "@prisma/client";
export type Grant = { granted: boolean; scope: string };
export type Snapshot = { roleName: string; keys: Record<string, Grant> };
export type Actor = { id: string; departmentId: string | null };
export type Context = { ownerId?: string | null; ownerIds?: string[]; departmentId?: string | null; departmentIds?: string[] };
export function permits(user: Actor, grant: Grant | undefined, ctx?: Context) {
  if (!grant?.granted) return false;
  if (grant.scope === "ALL") return true;
  if (grant.scope === "OWN") return !!ctx && (ctx.ownerId === user.id || !!ctx.ownerIds?.includes(user.id));
  if (grant.scope === "OWN_DEPARTMENT") return !!user.departmentId && !!ctx && (ctx.departmentId === user.departmentId || !!ctx.departmentIds?.includes(user.departmentId));
  return false;
}
const denied = { id: { in: [] as string[] } };
// "view" widens OWN to cases (and their clients) where the user holds an approved task (v0.10.2, AN-13/D9).
// "manage" keeps OWN to what the user created or is assigned to, so a task never grants edit rights.
export type ScopeUse = "view" | "manage";
export const APPROVED_TASK_STATUSES = ["TODO", "IN_PROGRESS", "COMPLETED"];
export function caseScope(user: Actor, grant?: Grant, use: ScopeUse = "view"): Prisma.CaseWhereInput {
  if (!grant?.granted) return denied;
  if (grant.scope === "ALL") return { deletedAt: null };
  if (grant.scope === "OWN") return { deletedAt: null, OR: [{ assignedToId: user.id }, { createdById: user.id }, ...(use === "view" ? [{ tasks: { some: { assignedToId: user.id, deletedAt: null, status: { in: APPROVED_TASK_STATUSES } } } }] : [])] };
  if (grant.scope === "OWN_DEPARTMENT" && user.departmentId) return { deletedAt: null, OR: [{ departmentId: user.departmentId }, { assignedTo: { departmentId: user.departmentId } }] };
  return denied;
}
export function taskScope(user: Actor, grant?: Grant): Prisma.TaskWhereInput {
  if (!grant?.granted) return denied;
  if (grant.scope === "ALL") return { deletedAt: null };
  if (grant.scope === "OWN") return { deletedAt: null, OR: [{ assignedToId: user.id }, { createdById: user.id }] };
  if (grant.scope === "OWN_DEPARTMENT" && user.departmentId) return { deletedAt: null, OR: [{ assignedTo: { departmentId: user.departmentId } }, { case: { departmentId: user.departmentId, deletedAt: null } }] };
  return denied;
}
export function clientScope(user: Actor, grant?: Grant, use: ScopeUse = "view"): Prisma.ClientWhereInput {
  if (!grant?.granted) return denied;
  if (grant.scope === "ALL") return { deletedAt: null };
  if (grant.scope === "OWN") return { deletedAt: null, OR: [{ createdById: user.id }, { cases: { some: caseScope(user, grant, use) } }] };
  if (grant.scope === "OWN_DEPARTMENT" && user.departmentId) return { deletedAt: null, OR: [{ createdBy: { departmentId: user.departmentId } }, { cases: { some: caseScope(user, grant, use) } }] };
  return denied;
}
export function matterScope(user: Actor, grant?: Grant): Prisma.MatterWhereInput {
  if (!grant?.granted) return denied;
  if (grant.scope === "ALL") return { deletedAt: null };
  if (grant.scope === "OWN") return { deletedAt: null, assignedToId: user.id };
  if (grant.scope === "OWN_DEPARTMENT" && user.departmentId) return { deletedAt: null, departmentId: user.departmentId };
  return denied;
}
export function workScope(user: Actor, grant?: Grant): Prisma.WorkLogWhereInput {
  if (!grant?.granted) return denied;
  if (grant.scope === "ALL") return { deletedAt: null };
  if (grant.scope === "OWN") return { deletedAt: null, userId: user.id };
  if (grant.scope === "OWN_DEPARTMENT" && user.departmentId) return { deletedAt: null, user: { departmentId: user.departmentId } };
  return denied;
}
