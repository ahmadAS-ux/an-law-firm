// v0.11.0 (permissions design §8): the one list the permissions screen is drawn from. Adding an option means
// adding a line here plus its label and help line in src/i18n/{ar,en}.ts (`permOpt.<key>`, `permOpt.<key>.help`).
// Only permissions the server actually checks are listed (design rule 13); the database may hold others.
import { isScoped } from "@/lib/permission-scopes";

export const PERMISSION_SECTIONS = ["clients", "cases", "matters", "tasks", "worklogs", "documents", "reports", "admin", "other"] as const;
export type PermissionSection = (typeof PERMISSION_SECTIONS)[number];

export type RegistryEntry = {
  /** Permission key in the database. */
  key: string;
  section: PermissionSection;
  /** Shown under, and only while, this permission is on (design §2 rule 3). */
  parent?: string;
  /** Risky options carry a warning badge (design §2 rule 8). */
  risk?: boolean;
};

export const PERMISSION_REGISTRY: RegistryEntry[] = [
  { key: "viewClients", section: "clients" },
  { key: "createClients", section: "clients", parent: "viewClients" },
  { key: "manageClients", section: "clients", parent: "viewClients" },

  { key: "viewCases", section: "cases" },
  { key: "createCases", section: "cases", parent: "viewCases" },
  { key: "manageCases", section: "cases", parent: "viewCases" },
  { key: "closeCases", section: "cases", parent: "manageCases" },
  { key: "viewAssignableUsers", section: "cases" },

  { key: "viewMatterContent", section: "matters" },
  { key: "createMatter", section: "matters", parent: "viewMatterContent" },
  { key: "approveMatter", section: "matters", parent: "viewMatterContent" },
  { key: "editApprovedMatter", section: "matters", parent: "viewMatterContent" },
  { key: "deleteMatter", section: "matters", parent: "viewMatterContent", risk: true },

  { key: "viewTasks", section: "tasks" },
  { key: "createTasks", section: "tasks", parent: "viewTasks" },
  { key: "editTasks", section: "tasks", parent: "viewTasks" },
  { key: "deleteTasks", section: "tasks", parent: "viewTasks", risk: true },
  { key: "approveTasks", section: "tasks" },

  { key: "addTimeEntry", section: "worklogs" },
  { key: "viewOwnTimeEntries", section: "worklogs" },
  { key: "editOwnTimeEntries", section: "worklogs", parent: "viewOwnTimeEntries" },
  { key: "deleteOwnTimeEntries", section: "worklogs", parent: "viewOwnTimeEntries", risk: true },
  { key: "viewOthersTimeEntries", section: "worklogs" },
  { key: "editOthersTimeEntries", section: "worklogs", parent: "viewOthersTimeEntries" },
  { key: "deleteOthersTimeEntries", section: "worklogs", parent: "viewOthersTimeEntries", risk: true },
  { key: "approveTimeEntries", section: "worklogs", parent: "viewOthersTimeEntries" },
  { key: "rejectTimeEntries", section: "worklogs", parent: "viewOthersTimeEntries" },

  { key: "viewFiles", section: "documents" },
  { key: "uploadFiles", section: "documents", parent: "viewFiles" },
  { key: "deleteFiles", section: "documents", parent: "viewFiles", risk: true },

  { key: "viewDashboard", section: "reports" },
  { key: "viewOwnReports", section: "reports" },
  { key: "viewDepartmentReports", section: "reports" },
  { key: "viewAllReports", section: "reports", risk: true },

  { key: "manageUsers", section: "admin", risk: true },
  { key: "viewPermissions", section: "admin" },
  { key: "editPermissions", section: "admin", parent: "viewPermissions", risk: true },
  { key: "systemSettings", section: "admin" },
  { key: "viewAuditLog", section: "admin" },
  { key: "viewDepartments", section: "admin" },
  { key: "manageDepartments", section: "admin", parent: "viewDepartments" },
  { key: "viewWorkTypes", section: "admin" },
  { key: "manageWorkTypes", section: "admin", parent: "viewWorkTypes" },

  { key: "viewNotifications", section: "other" },
  { key: "runConflictChecks", section: "other" },
];

const BY_KEY = new Map(PERMISSION_REGISTRY.map((e) => [e.key, e]));
export const registryEntry = (key: string) => BY_KEY.get(key);
/** Whether the screen offers a scope choice (own / department / all) under this switch. */
export const hasScopeChoice = (key: string) => isScoped(key);
export const sectionEntries = (section: PermissionSection) => PERMISSION_REGISTRY.filter((e) => e.section === section);
export const labelKey = (key: string) => `permOpt.${key}`;
export const helpKey = (key: string) => `permOpt.${key}.help`;
