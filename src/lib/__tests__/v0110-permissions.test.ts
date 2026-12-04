import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_MATRIX } from "../../../prisma/seed/policy";
import { PERMISSION_REGISTRY, PERMISSION_SECTIONS, helpKey, labelKey } from "../permission-registry";
import { brokenSaveRule, rolesHolding, type PermissionSnapshot } from "../permission-versions";
import { NUMBER_FORMAT_PRESETS, isValidNumberFormat, nextSequence, sequenceOf } from "../record-number-format";
import { en } from "../../i18n/en";
import { ar } from "../../i18n/ar";

// Keys the server never checks (AN-15 mapping table C5): they must not be shown (design rule 13).
const DEAD = ["activateMatter", "assignTeamMembers", "viewFinancialReports", "generateInvoices", "manageBilling", "managePermissions", "lockBilledEntries", "viewBillingRates", "modifyBillingRates", "viewClientConfidential", "viewConflictChecks"];

describe("v0.11.0 permissions registry", () => {
  const defined = new Set(PERMISSIONS.map((p) => p.key));
  it("lists only keys that exist, once each, and none of the dead ones", () => {
    const keys = PERMISSION_REGISTRY.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect([k, defined.has(k)]).toEqual([k, true]);
    for (const k of DEAD) expect(keys).not.toContain(k);
  });
  it("every option has a label and a help line in Arabic and English", () => {
    for (const e of PERMISSION_REGISTRY) for (const k of [labelKey(e.key), helpKey(e.key)]) {
      expect([k, !!ar[k], !!en[k]]).toEqual([k, true, true]);
    }
    for (const s of PERMISSION_SECTIONS) expect([s, !!ar[`permSection.${s}`]]).toEqual([s, true]);
  });
  it("a sub-option's parent is listed earlier in the same section", () => {
    PERMISSION_REGISTRY.forEach((e, i) => {
      if (!e.parent) return;
      const p = PERMISSION_REGISTRY.findIndex((x) => x.key === e.parent);
      expect([e.key, p >= 0 && p < i && PERMISSION_REGISTRY[p].section === e.section]).toEqual([e.key, true]);
    });
  });
});

describe("v0.11.0 split keys and approvers in the template (new databases)", () => {
  it("Employee may add clients and cases, but not close cases or delete work logs (design defaults)", () => {
    expect(ROLE_MATRIX.EMPLOYEE.createClients).toMatchObject({ granted: true, scope: "OWN" });
    expect(ROLE_MATRIX.EMPLOYEE.createCases).toMatchObject({ granted: true, scope: "OWN" });
    expect(ROLE_MATRIX.EMPLOYEE.closeCases.granted).toBe(false);
    expect(ROLE_MATRIX.EMPLOYEE.deleteOwnTimeEntries.granted).toBe(false);
    expect(ROLE_MATRIX.PARTNER.closeCases).toMatchObject({ granted: true, isLocked: true });
  });
});

describe("v0.11.0 save rules (design §7)", () => {
  const base = (): PermissionSnapshot => ({
    PARTNER: { editPermissions: { granted: true, scope: "ALL" }, approveTasks: { granted: true, scope: "ALL" } },
    ADMIN_STAFF: { editPermissions: { granted: false, scope: "ALL" }, approveTasks: { granted: true, scope: "ALL" } },
    EMPLOYEE: { editPermissions: { granted: false, scope: "ALL" }, approveTasks: { granted: false, scope: "ALL" } },
  });
  const withUsers = new Set(["PARTNER", "ADMIN_STAFF", "EMPLOYEE"]);
  it("allows a normal change", () => expect(brokenSaveRule(base(), "PARTNER", withUsers)).toBeNull());
  it("refuses removing permission management from the person's own role", () => {
    const s = base(); s.PARTNER.editPermissions.granted = false; s.ADMIN_STAFF.editPermissions.granted = true;
    expect(brokenSaveRule(s, "PARTNER", withUsers)).toBe("perm.selfLockout");
  });
  it("refuses when only roles without users could still manage permissions", () => {
    const s = base(); s.EMPLOYEE.editPermissions.granted = true;
    expect(brokenSaveRule(s, "EMPLOYEE", new Set(["ADMIN_STAFF"]))).toBe("perm.selfLockout");
  });
  it("refuses when nobody with users could approve tasks (scope ALL needed)", () => {
    const s = base(); s.PARTNER.approveTasks.scope = "OWN"; s.ADMIN_STAFF.approveTasks.granted = false;
    expect(brokenSaveRule(s, "PARTNER", withUsers)).toBe("perm.noApprover");
    expect(rolesHolding(base(), "approveTasks", true)).toEqual(["PARTNER", "ADMIN_STAFF"]);
  });
});

describe("v0.11.0 numbering without yearly restart", () => {
  it("counts across years when the year is not fixed", () => {
    const existing = ["AN-2026-0041", "AN-2027-0003", "2027/0099"];
    expect(sequenceOf("AN-{YYYY}-{NNNN}", null, "AN-2026-0041")).toBe(41);
    expect(nextSequence("AN-{YYYY}-{NNNN}", null, existing)).toBe(42);
    expect(nextSequence("AN-{YYYY}-{NNNN}", 2027, existing)).toBe(4);
  });
  it("every offered format is valid", () => {
    for (const p of [...NUMBER_FORMAT_PRESETS.case, ...NUMBER_FORMAT_PRESETS.matter]) expect([p, isValidNumberFormat(p)]).toEqual([p, true]);
  });
});

import { documentsEnabled } from "../documents";
describe("v0.11.0 client data boundary", () => {
  it("document upload stays off unless DOCUMENTS_ENABLED is exactly true", () => {
    expect(documentsEnabled({})).toBe(false);
    expect(documentsEnabled({ DOCUMENTS_ENABLED: "yes" })).toBe(false);
    expect(documentsEnabled({ DOCUMENTS_ENABLED: "true" })).toBe(true);
  });
  it("the permissions screen does not offer document options", () => {
    const keys = PERMISSION_REGISTRY.map((e) => e.key);
    for (const k of ["viewFiles", "uploadFiles", "deleteFiles"]) expect(keys).not.toContain(k);
    expect(PERMISSION_SECTIONS as readonly string[]).not.toContain("documents");
  });
});
