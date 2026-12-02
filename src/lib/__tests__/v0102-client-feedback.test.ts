// v0.10.2: client feedback Phase 0 (AN-01, AN-03, AN-04, AN-05, AN-13).
import { describe, it, expect } from "vitest";
import { localName, localTitle, caseLabel, matchesQuery } from "../local-name";
import { apiErrorText } from "../api-error";
import { validateClientInput, duplicateWhere, checkPhone } from "../client-input";
import { caseScope, clientScope, APPROVED_TASK_STATUSES } from "../scope";
import { savableScope, isScoped } from "../permission-scopes";
import { formatDay } from "../format-date";
import { fill } from "../fill";
import { ROLE_MATRIX } from "../../../prisma/seed/policy";

describe("AN-03 names follow the UI language with a fallback", () => {
  it("uses the UI language first", () => {
    expect(localName({ name: "Acme", nameAr: "أكمي" }, "ar")).toBe("أكمي");
    expect(localName({ name: "Acme", nameAr: "أكمي" }, "en")).toBe("Acme");
  });
  it("never renders an empty name when one language is missing", () => {
    expect(localName({ name: "Acme", nameAr: "" }, "ar")).toBe("Acme");
    expect(localName({ name: "  ", nameAr: "أكمي" }, "en")).toBe("أكمي");
    expect(localName(null, "ar")).toBe("");
  });
  it("labels a case as number and title", () => {
    expect(caseLabel({ caseNumber: "AN-2026-0007", title: "Claim", titleAr: "مطالبة" }, "ar")).toBe("AN-2026-0007 — مطالبة");
    expect(caseLabel({ caseNumber: "AN-2026-0007", title: "", titleAr: "" }, "en")).toBe("AN-2026-0007");
    expect(localTitle({ title: "", titleAr: "مطالبة" }, "en")).toBe("مطالبة");
  });
  it("search matches both languages whatever the UI language", () => {
    expect(matchesQuery(["Acme Trading", "أكمي للتجارة"], "أكمي")).toBe(true);
    expect(matchesQuery(["Acme Trading", "أكمي للتجارة"], "acme")).toBe(true);
    expect(matchesQuery(["Acme Trading", null], "zzz")).toBe(false);
    expect(matchesQuery([], "  ")).toBe(true);
  });
});

describe("AN-05 server errors become plain messages", () => {
  const t = (k: string) => (k.startsWith("missing.") ? k : "T:" + k);
  it("maps a raw Forbidden to the permission message", () => {
    expect(apiErrorText(t, 403, { error: "Forbidden" })).toBe("T:errors.forbidden");
  });
  it("prefers a known code from the server", () => {
    expect(apiErrorText(t, 400, { error: "Invalid client", code: "clients.phoneInvalid" })).toBe("T:clients.phoneInvalid");
  });
  it("ignores an unknown code and falls back to the status", () => {
    expect(apiErrorText(t, 409, { code: "missing.CONFLICT" })).toBe("T:errors.duplicate");
    expect(apiErrorText(t, 500, null)).toBe("T:errors.generic");
  });
});

describe("AN-01/AN-05 client input", () => {
  it("accepts an Arabic name alone or an English name alone", () => {
    expect(validateClientInput({ nameAr: "شركة المثال" }).ok).toBe(true);
    expect(validateClientInput({ name: "Example Co" }).ok).toBe(true);
  });
  it("needs at least one name", () => {
    expect(validateClientInput({ name: " ", nameAr: "" })).toEqual({ ok: false, code: "clients.nameRequired" });
  });
  it("checks email and phone only when given", () => {
    expect(validateClientInput({ name: "X", email: "123" })).toEqual({ ok: false, code: "clients.emailInvalid" });
    expect(validateClientInput({ name: "X", phone: "123" })).toEqual({ ok: false, code: "clients.phoneInvalid" });
    expect(validateClientInput({ name: "X", phone: "abc1234567" })).toEqual({ ok: false, code: "clients.phoneInvalid" });
    expect(checkPhone("+966 50 123 4567")).toBe(true);
    expect(checkPhone("(011) 456-7890")).toBe(true);
    expect(validateClientInput({ name: "X", email: "a@b.co", phone: "" }).ok).toBe(true);
  });
  it("trims what it stores", () => {
    const r = validateClientInput({ name: "  Acme ", nameAr: " أكمي " });
    expect(r.ok && r.data).toEqual({ name: "Acme", nameAr: "أكمي", email: "", phone: "" });
  });
});

describe("duplicate check skips empty names (blocked every second client with no Arabic name)", () => {
  it("never compares an empty Arabic name", () => {
    const where = duplicateWhere({ name: "Acme", nameAr: "" });
    expect(where?.OR).toEqual([{ name: { equals: "Acme", mode: "insensitive" } }]);
  });
  it("has nothing to compare when both are empty", () => {
    expect(duplicateWhere({ name: "", nameAr: "" })).toBeNull();
  });
  it("ignores deleted clients and can exclude the record being edited", () => {
    expect(duplicateWhere({ name: "", nameAr: "أكمي" }, "c1")).toEqual({ deletedAt: null, OR: [{ nameAr: { equals: "أكمي" } }], id: { not: "c1" } });
  });
});

describe("AN-13/D9 OWN scope", () => {
  const user = { id: "u1", departmentId: "d1" };
  const own = { granted: true, scope: "OWN" };
  const taskRule = { tasks: { some: { assignedToId: "u1", deletedAt: null, status: { in: APPROVED_TASK_STATUSES } } } };
  it("viewing a case counts an approved task assigned to the user", () => {
    expect(caseScope(user, own).OR).toContainEqual(taskRule);
    expect(APPROVED_TASK_STATUSES).not.toContain("PENDING_APPROVAL");
    expect(APPROVED_TASK_STATUSES).not.toContain("REJECTED");
  });
  it("editing never counts tasks", () => {
    expect(caseScope(user, own, "manage").OR).not.toContainEqual(taskRule);
    expect(JSON.stringify(clientScope(user, own, "manage"))).not.toContain("tasks");
  });
  it("client visibility inherits the case rule", () => {
    expect(JSON.stringify(clientScope(user, own))).toContain("tasks");
  });
  it("ALL and denied grants are unchanged", () => {
    expect(caseScope(user, { granted: true, scope: "ALL" })).toEqual({ deletedAt: null });
    expect(caseScope(user, { granted: false, scope: "ALL" })).toEqual({ id: { in: [] } });
  });
});

describe("D8 default template", () => {
  it("lets an Employee add and edit own clients and cases", () => {
    expect(ROLE_MATRIX.EMPLOYEE.manageClients).toEqual({ granted: true, scope: "OWN" });
    expect(ROLE_MATRIX.EMPLOYEE.manageCases).toEqual({ granted: true, scope: "OWN" });
  });
  it("changes nothing else about approvals", () => {
    expect(ROLE_MATRIX.EMPLOYEE.approveTasks.granted).toBe(false);
    expect(ROLE_MATRIX.ACCOUNTANT.manageClients.granted).toBe(false);
    expect(ROLE_MATRIX.SYSTEM_ADMIN.manageClients.granted).toBe(false);
  });
});

describe("AN-13 scope picker", () => {
  it("offers scope only where the server enforces it", () => {
    expect(isScoped("viewClients")).toBe(true);
    expect(isScoped("systemSettings")).toBe(false);
  });
  it("never sends a scope the API refuses", () => {
    expect(savableScope("PARTIAL")).toBe("OWN");
    expect(savableScope("OWN_DEPARTMENT")).toBe("OWN_DEPARTMENT");
  });
});

describe("AN-05 dates and sentences", () => {
  it("writes a date-field day in the UI language, Gregorian, without shifting it", () => {
    expect(formatDay("2026-12-02", "en")).toBe("2 December 2026");
    const ar = formatDay("2026-12-02", "ar", true);
    expect(ar).toContain("ديسمبر");
    expect(ar).toContain("٢٠٢٦");
    expect(formatDay("", "ar")).toBe("");
  });
  it("fills placeholders", () => {
    expect(fill("{hours} h on {client}", { hours: 1.5, client: "Acme" })).toBe("1.5 h on Acme");
    expect(fill("{x}", {})).toBe("{x}");
  });
});
