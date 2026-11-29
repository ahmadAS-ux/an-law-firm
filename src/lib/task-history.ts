// Turns task audit rows into a UI-safe history: only governed task fields, never full row snapshots.
export const HISTORY_FIELDS = ["title", "titleAr", "description", "descriptionAr", "dueDate", "assignedToId", "priority", "status", "caseId"] as const;
export const HISTORY_ACTIONS = ["TASK_CREATED", "TASK_APPROVED", "TASK_REJECTED", "TASK_UPDATED", "TASK_REOPENED", "TASK_CHANGE_REQUESTED", "TASK_CHANGE_APPROVED", "TASK_CHANGE_REJECTED", "TASK_CHANGE_WITHDRAWN", "TASK_DELETED"] as const;
export type HistoryChange = { field: string; previous: unknown; next: unknown };
export type HistoryEntry = { id: string; action: string; at: string; actor: { id: string; name: string; nameAr: string } | null; changes: HistoryChange[]; note: string | null };

const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {});
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export function historyEntry(row: { id: string; action: string; createdAt: Date | string; details: string | null; user?: { id: string; name: string; nameAr: string } | null }): HistoryEntry {
  let details: Record<string, unknown> = {};
  try { details = record(row.details ? JSON.parse(row.details) : {}); } catch { details = {}; }
  const changes: HistoryChange[] = [];
  let note: string | null = null;
  if ("before" in details && "after" in details) {
    const before = record(details.before), after = record(details.after);
    for (const field of HISTORY_FIELDS) if (field in after && !same(before[field], after[field])) changes.push({ field, previous: before[field] ?? null, next: after[field] ?? null });
    if (row.action === "TASK_REJECTED" && typeof after.rejectionNote === "string") note = after.rejectionNote;
  } else if ("newValues" in details) {
    const previous = record(details.previousValues), next = record(details.newValues);
    for (const field of HISTORY_FIELDS) if (field in next) changes.push({ field, previous: previous[field] ?? null, next: next[field] ?? null });
    if (typeof details.reviewNote === "string" && details.reviewNote) note = details.reviewNote;
  }
  const actor = row.user ? { id: row.user.id, name: row.user.name, nameAr: row.user.nameAr } : null;
  return { id: row.id, action: row.action, at: new Date(row.createdAt).toISOString(), actor, changes, note };
}
