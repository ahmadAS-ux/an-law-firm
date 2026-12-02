// AN-16: every API error carries an i18n key as `error` (some routes also send the same key as `code`).
// Pages turn it into text here, so no raw server word, English sentence or technical detail reaches the
// screen. A value that is not a known key falls back to a plain message chosen by the HTTP status.
import { en } from "@/i18n/en";
import { fill } from "@/lib/fill";

export type Translate = (key: string) => string;

export function isMessageKey(value: unknown): value is string {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(en, value);
}

/** Status 0 means the request never reached the server (offline, blocked, DNS). */
export function apiErrorKey(status: number, body: unknown, fallbackKey = "errors.generic"): string {
  const b = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (isMessageKey(b.code)) return b.code;
  if (isMessageKey(b.error)) return b.error;
  if (status === 0) return "errors.network";
  if (status === 401) return "errors.sessionExpired";
  if (status === 403) return "errors.forbidden";
  if (status === 404) return "errors.notFound";
  if (status === 409) return "errors.duplicate";
  if (status === 400 || status === 422) return "errors.invalid";
  return isMessageKey(fallbackKey) ? fallbackKey : "errors.generic";
}

/**
 * Text for a failed API call, in the UI language. Pass `lang` so a permission refusal can name the
 * missing permission ("You don't have the “Manage clients” permission…"); without it the generic
 * refusal is shown.
 */
export function apiErrorText(t: Translate, status: number, body: unknown, fallbackKey = "errors.generic", lang?: string): string {
  const key = apiErrorKey(status, body, fallbackKey);
  if (key === "errors.forbidden" && lang) {
    const p = body && typeof body === "object" ? (body as { permission?: { label?: unknown; labelAr?: unknown } }).permission : undefined;
    const label = lang === "ar" ? p?.labelAr || p?.label : p?.label || p?.labelAr;
    if (typeof label === "string" && label.trim()) return fill(t("errors.forbiddenPermission"), { permission: label.trim() });
  }
  return t(key);
}

/** Reads a failed response's JSON body (or nothing) and returns its text. */
export async function responseErrorText(t: Translate, res: Response, fallbackKey = "errors.generic", lang?: string): Promise<string> {
  const body = await res.json().catch(() => ({}));
  return apiErrorText(t, res.status, body, fallbackKey, lang);
}
