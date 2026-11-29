import { en } from "@/i18n/en";
import { ar } from "@/i18n/ar";

// Bilingual page shown with the staging Basic-auth challenge, so a first-time user who cancels
// the browser prompt sees how the two-step sign-in works instead of a raw JSON error.
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function section(dict: Record<string, string>, lang: "ar" | "en") {
  const t = (key: string) => escapeHtml(dict[key] ?? key);
  return `<section lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><h1>${t("siteAccess.title")}</h1><p>${t("siteAccess.intro")}</p><ol><li>${t("siteAccess.step1")}</li><li>${t("siteAccess.step2")}</li></ol><p>${t("siteAccess.help")}</p><p><a href="">${t("siteAccess.retry")}</a></p></section>`;
}

export function siteAccessPage() {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(en["siteAccess.title"])}</title><style>body{margin:0;background:#FAFAFA;color:#1A1A1A;font-family:Tajawal,Tahoma,"DM Sans",system-ui,sans-serif;line-height:1.7}main{max-width:40rem;margin:0 auto;padding:2rem 1rem}section{background:#fff;border:1px solid #e5e5e5;border-top:3px solid #B8963E;border-radius:8px;padding:1.25rem 1.5rem;margin-bottom:1.25rem}h1{font-size:1.25rem;margin:0 0 .75rem}a{color:#7A5C14;font-weight:700}li{margin-bottom:.5rem}</style></head><body><main>${section(ar, "ar")}${section(en, "en")}</main></body></html>`;
}
