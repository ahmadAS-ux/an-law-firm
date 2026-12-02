import { describe, expect, it } from "vitest";
import { apiErrorKey, apiErrorText, isMessageKey } from "../api-error";
import { checkErrorCodes } from "../../../scripts/check-error-codes";
import { en } from "../../i18n/en";
import { ar } from "../../i18n/ar";

const tAr = (k: string) => ar[k] ?? k;
const tEn = (k: string) => en[k] ?? k;
const LATIN = /[A-Za-z]/;

describe("v0.11.0 AN-16 — messages in the UI language", () => {
  it("every message reference in the code has an Arabic and an English text", () => {
    const { checked, findings } = checkErrorCodes();
    expect(findings).toEqual([]);
    expect(checked).toBeGreaterThan(500);
  });

  it("an i18n key in `code` or `error` wins; anything else falls back by status", () => {
    expect(apiErrorKey(400, { error: "workLog.hoursInvalid" })).toBe("workLog.hoursInvalid");
    expect(apiErrorKey(400, { error: "x", code: "clients.phoneInvalid" })).toBe("clients.phoneInvalid");
    expect(apiErrorKey(403, { error: "Forbidden" })).toBe("errors.forbidden");
    expect(apiErrorKey(401, {})).toBe("errors.sessionExpired");
    expect(apiErrorKey(0, null)).toBe("errors.network");
    expect(apiErrorKey(500, "<html>")).toBe("errors.generic");
    expect(apiErrorKey(500, {}, "tasks.failed")).toBe("tasks.failed");
    expect(apiErrorKey(500, {}, "not.aKey")).toBe("errors.generic");
    expect(isMessageKey("constructor")).toBe(false);
  });

  it("a refusal names the missing permission in the UI language", () => {
    const body = { error: "errors.forbidden", permission: { key: "manageClients", label: "Manage clients", labelAr: "إدارة العملاء" } };
    expect(apiErrorText(tAr, 403, body, undefined, "ar")).toBe("ليست لديك صلاحية «إدارة العملاء». راجع مدير النظام.");
    expect(apiErrorText(tEn, 403, body, undefined, "en")).toBe("You don't have the “Manage clients” permission. Ask your system administrator.");
    expect(apiErrorText(tAr, 403, { error: "errors.forbidden" }, undefined, "ar")).toBe(ar["errors.forbidden"]);
    expect(apiErrorText(tAr, 403, body)).toBe(ar["errors.forbidden"]);
  });

  it("the Arabic texts of the shared error messages contain no Latin words", () => {
    const keys = Object.keys(ar).filter((k) => k.startsWith("errors.") || k === "auth.fieldsRequired" || k === "auth.failed");
    expect(keys.length).toBeGreaterThan(9);
    for (const k of keys) expect([k, LATIN.test(ar[k].replace("{permission}", ""))]).toEqual([k, false]);
  });

  it("each shared message says what to do, not only what happened", () => {
    for (const k of ["errors.generic", "errors.sessionExpired", "errors.forbidden", "errors.notFound", "errors.duplicate", "errors.invalid", "errors.network", "errors.forbiddenPermission"]) {
      expect([k, ar[k].split(".").filter((s) => s.trim()).length >= 2]).toEqual([k, true]);
      expect([k, en[k].split(/[.;]/).filter((s) => s.trim()).length >= 2]).toEqual([k, true]);
    }
  });
});
