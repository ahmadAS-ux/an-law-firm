// BUG-074 (v0.10.3) / firm options (v0.11.0): number patterns, without any database access, so the firm options
// screen can show a live example. Pattern tokens: {YYYY} = year (Riyadh time); {N…} = sequence padded to the Ns.
export type NumberKind = "case" | "matter";
export const NUMBER_FORMAT_KEYS: Record<NumberKind, string> = { case: "CASE_NUMBER_FORMAT", matter: "MATTER_NUMBER_FORMAT" };
export const NUMBER_YEARLY_KEYS: Record<NumberKind, string> = { case: "CASE_NUMBER_YEARLY", matter: "MATTER_NUMBER_YEARLY" };
export const DEFAULT_NUMBER_FORMATS: Record<NumberKind, string> = { case: "AN-{YYYY}-{NNNN}", matter: "MTR-{YYYY}-{NNNN}" };
/** Ready-made formats offered on the firm options tab (design §6: a choice, not free text, at level A). */
export const NUMBER_FORMAT_PRESETS: Record<NumberKind, string[]> = {
  case: ["AN-{YYYY}-{NNNN}", "{YYYY}/{NNNN}", "{NNNN}/{YYYY}"],
  matter: ["MTR-{YYYY}-{NNNN}", "M-{YYYY}/{NNNN}", "{YYYY}/M{NNNN}"],
};

const SEQ_TOKEN = /\{(N{1,8})\}/;
const LITERAL = /^[A-Za-z0-9/_.\- ]*$/;

/** A usable pattern has one {YYYY}, one {N…} and only plain characters around them. */
export function isValidNumberFormat(pattern: unknown): pattern is string {
  if (typeof pattern !== "string" || pattern.length === 0 || pattern.length > 40) return false;
  if (pattern.split("{YYYY}").length !== 2 || (pattern.match(/\{N{1,8}\}/g) ?? []).length !== 1) return false;
  return LITERAL.test(pattern.replace("{YYYY}", "").replace(SEQ_TOKEN, ""));
}

/** Calendar year of a moment in Riyadh time (a case opened at 01:00 on 1 January in Riyadh is next year's). */
export function riyadhYear(date: Date): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", year: "numeric" }).format(date));
}

export function formatRecordNumber(pattern: string, year: number, seq: number): string {
  const width = (pattern.match(SEQ_TOKEN) ?? ["", "NNNN"])[1].length;
  return pattern.replace("{YYYY}", String(year)).replace(SEQ_TOKEN, String(seq).padStart(width, "0"));
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The sequence inside `value` if it was made from `pattern` for `year` (null = any year), else null. */
export function sequenceOf(pattern: string, year: number | null, value: string): number | null {
  const width = (pattern.match(SEQ_TOKEN) ?? ["", "NNNN"])[1].length;
  const [before, after] = pattern.split(SEQ_TOKEN.exec(pattern)?.[0] ?? "{NNNN}");
  const y = (s: string) => escapeRe(s).replace(escapeRe("{YYYY}"), year === null ? "\\d{4}" : String(year));
  const re = new RegExp("^" + y(before) + `(\\d{${width},})` + y(after) + "$");
  const m = re.exec(value);
  return m ? parseInt(m[1], 10) : null;
}

export function nextSequence(pattern: string, year: number | null, existing: string[]): number {
  let max = 0;
  for (const v of existing) { const s = sequenceOf(pattern, year, v); if (s !== null && s > max) max = s; }
  return max + 1;
}
