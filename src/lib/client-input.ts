// AN-01/AN-03/AN-05: client form rules, shared by the browser (instant feedback) and the API (authority).
import type { Prisma } from "@prisma/client";

export type ClientFields = { name: string; nameAr: string; email: string; phone: string };
export type ClientCheck = { ok: true; data: ClientFields } | { ok: false; code: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARS = /^[+\d\s()-]+$/;

export function checkEmail(value: string): boolean {
  return !value || (value.length <= 254 && EMAIL.test(value));
}

export function checkPhone(value: string): boolean {
  if (!value) return true;
  const digits = value.replace(/\D/g, "").length;
  return PHONE_CHARS.test(value) && digits >= 7 && digits <= 15;
}

/** `partial` validates only the fields present (edits); creation needs at least one name. */
export function validateClientInput(body: unknown, partial = false): ClientCheck {
  const src = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const text = (k: string) => (typeof src[k] === "string" ? (src[k] as string).trim() : "");
  const data: ClientFields = { name: text("name"), nameAr: text("nameAr"), email: text("email"), phone: text("phone") };
  const touchesName = !partial || "name" in src || "nameAr" in src;
  if (touchesName && !data.name && !data.nameAr) return { ok: false, code: "clients.nameRequired" };
  if (data.name.length > 200 || data.nameAr.length > 200) return { ok: false, code: "clients.nameTooLong" };
  if (!checkEmail(data.email)) return { ok: false, code: "clients.emailInvalid" };
  if (!checkPhone(data.phone)) return { ok: false, code: "clients.phoneInvalid" };
  return { ok: true, data };
}

/**
 * Possible-duplicate lookup. Empty values are skipped: before v0.10.2 an empty Arabic name matched
 * every other client saved without one, so the second such client was always refused.
 */
export function duplicateWhere(data: Pick<ClientFields, "name" | "nameAr">, excludeId?: string): Prisma.ClientWhereInput | null {
  const or: Prisma.ClientWhereInput[] = [];
  if (data.name) or.push({ name: { equals: data.name, mode: "insensitive" } });
  if (data.nameAr) or.push({ nameAr: { equals: data.nameAr } });
  if (!or.length) return null;
  return { deletedAt: null, OR: or, ...(excludeId ? { id: { not: excludeId } } : {}) };
}
