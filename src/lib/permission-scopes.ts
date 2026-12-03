// AN-13: permissions whose scope the server enforces through clientScope / caseScope / taskScope,
// so the scope chosen in Settings › Permissions changes what the role can see or edit.
export const SCOPED_PERMISSIONS = ["viewClients", "manageClients", "viewCases", "manageCases", "closeCases", "viewTasks", "viewFiles"] as const;
export const EDITABLE_SCOPES = ["ALL", "OWN_DEPARTMENT", "OWN"] as const;

export function isScoped(key: string): boolean {
  return (SCOPED_PERMISSIONS as readonly string[]).includes(key);
}

/** The matrix API accepts only the editable scopes; anything else (legacy "PARTIAL") is sent as the narrowest. */
export function savableScope(scope: string): string {
  return (EDITABLE_SCOPES as readonly string[]).includes(scope) ? scope : "OWN";
}
