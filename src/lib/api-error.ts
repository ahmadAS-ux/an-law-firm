// AN-05: never show a raw server word such as "Forbidden" to a user.
// A response may carry `code` (an i18n key); otherwise the HTTP status picks a plain message.
export type Translate = (key: string) => string;

export function apiErrorText(t: Translate, status: number, body: unknown, fallbackKey = "errors.generic"): string {
  const code = body && typeof body === "object" && "code" in body ? String((body as { code: unknown }).code ?? "") : "";
  if (code && t(code) !== code) return t(code);
  if (status === 401) return t("errors.sessionExpired");
  if (status === 403) return t("errors.forbidden");
  if (status === 404) return t("errors.notFound");
  if (status === 409) return t("errors.duplicate");
  if (status === 400 || status === 422) return t("errors.invalid");
  return t(fallbackKey);
}
