// Permission each dashboard section needs: the same key its page's API checks. Shared by the sidebar (hide links)
// and the dashboard layout (show "no permission" instead of an empty page when a URL is opened directly).
// v0.11.0 (AN-15 C6): every rule is a permission; role names no longer open or close a section.
export type RouteRule = { prefix: string; perm?: string };
export const ROUTE_RULES: RouteRule[] = [
  { prefix: "/clients", perm: "viewClients" },
  { prefix: "/cases", perm: "viewCases" },
  { prefix: "/matters", perm: "viewMatterContent" },
  { prefix: "/tasks", perm: "viewTasks" },
  { prefix: "/approvals", perm: "approveTasks" },
  { prefix: "/work-logs/dashboard", perm: "viewAllReports" },
  { prefix: "/work-logs", perm: "viewOwnTimeEntries" },
  { prefix: "/calendar", perm: "viewTasks" },
  { prefix: "/files", perm: "viewFiles" },
  { prefix: "/services", perm: "manageWorkTypes" },
  { prefix: "/hr-reports", perm: "viewAllReports" },
  { prefix: "/audit-log", perm: "viewAuditLog" },
  { prefix: "/conflict-check", perm: "runConflictChecks" },
  { prefix: "/notifications", perm: "viewNotifications" },
  { prefix: "/users", perm: "manageUsers" },
  { prefix: "/settings/users", perm: "manageUsers" },
  { prefix: "/settings/permissions", perm: "viewPermissions" },
  { prefix: "/settings/departments", perm: "systemSettings" },
  { prefix: "/settings", perm: "systemSettings" },
];

/** Most specific rule for a path, or null when the section is open to every signed-in user (dashboard). */
export function ruleFor(pathname: string): RouteRule | null {
  return ROUTE_RULES.filter((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/")).sort((a, b) => b.prefix.length - a.prefix.length)[0] ?? null;
}

export function mayOpen(pathname: string, user: { roleName: string | null; permissions: { keys: Record<string, { granted: boolean } | undefined> } } | null): boolean {
  if (!user) return false;
  const rule = ruleFor(pathname);
  if (!rule) return true;
  if (rule.perm && !user.permissions.keys[rule.perm]?.granted) return false;
  return true;
}
