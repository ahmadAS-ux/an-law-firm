// AN-03: one rule for every record that has an English and an Arabic name or title.
// Arabic UI shows the Arabic value and falls back to English; English UI does the reverse,
// so a record with only one name never renders as an empty cell.
export type Named = { name?: string | null; nameAr?: string | null } | null | undefined;
export type Titled = { title?: string | null; titleAr?: string | null } | null | undefined;

function pick(en: string | null | undefined, ar: string | null | undefined, lang: string): string {
  const e = (en ?? "").trim();
  const a = (ar ?? "").trim();
  return lang === "ar" ? a || e : e || a;
}

export function localName(x: Named, lang: string): string {
  return x ? pick(x.name, x.nameAr, lang) : "";
}

export function localTitle(x: Titled, lang: string): string {
  return x ? pick(x.title, x.titleAr, lang) : "";
}

/** Case label used in every picker and confirmation: "CASE-NUMBER — title". */
export function caseLabel(x: (Titled & { caseNumber?: string | null }) | null | undefined, lang: string): string {
  if (!x) return "";
  const title = localTitle(x, lang);
  return [x.caseNumber ?? "", title].filter(Boolean).join(" — ");
}

/** Search matches either language, whatever the UI language is. */
export function matchesQuery(values: (string | null | undefined)[], query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return values.some((v) => (v ?? "").toLowerCase().includes(q));
}
