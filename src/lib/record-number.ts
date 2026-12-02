// BUG-074 (v0.10.3): case and matter numbers come from a firm option, not from code.
// Pattern tokens: {YYYY} = year of the opening date in Riyadh time; {N…} = the yearly sequence, padded to the
// number of Ns. Default = the style used so far, so nothing changes for existing numbers. The firm options tab
// (v0.11.0) will let the firm change the pattern; it is stored in SystemFlag under NUMBER_FORMAT_KEYS.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type NumberKind = "case" | "matter";
export const NUMBER_FORMAT_KEYS: Record<NumberKind, string> = { case: "CASE_NUMBER_FORMAT", matter: "MATTER_NUMBER_FORMAT" };
export const DEFAULT_NUMBER_FORMATS: Record<NumberKind, string> = { case: "AN-{YYYY}-{NNNN}", matter: "MTR-{YYYY}-{NNNN}" };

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

/** The sequence inside `value` if it was made from `pattern` for `year`, else null. */
export function sequenceOf(pattern: string, year: number, value: string): number | null {
  const width = (pattern.match(SEQ_TOKEN) ?? ["", "NNNN"])[1].length;
  const [before, after] = pattern.split(SEQ_TOKEN.exec(pattern)?.[0] ?? "{NNNN}");
  const re = new RegExp("^" + escapeRe(before.replace("{YYYY}", String(year))) + `(\\d{${width},})` + escapeRe(after.replace("{YYYY}", String(year))) + "$");
  const m = re.exec(value);
  return m ? parseInt(m[1], 10) : null;
}

export function nextSequence(pattern: string, year: number, existing: string[]): number {
  let max = 0;
  for (const v of existing) { const s = sequenceOf(pattern, year, v); if (s !== null && s > max) max = s; }
  return max + 1;
}

export async function numberFormat(kind: NumberKind): Promise<string> {
  const flag = await prisma.systemFlag.findUnique({ where: { key: NUMBER_FORMAT_KEYS[kind] } }).catch(() => null);
  return isValidNumberFormat(flag?.value) ? flag.value : DEFAULT_NUMBER_FORMATS[kind];
}

async function numbersForYear(kind: NumberKind, year: number): Promise<string[]> {
  // Deleted records keep their numbers, so they are included: a number is never reused.
  if (kind === "case") return (await prisma.case.findMany({ where: { caseNumber: { contains: String(year) } }, select: { caseNumber: true } })).map((r) => r.caseNumber);
  return (await prisma.matter.findMany({ where: { matterNumber: { contains: String(year) } }, select: { matterNumber: true } })).map((r) => r.matterNumber);
}

const isNumberClash = (e: unknown, field: string) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && JSON.stringify(e.meta?.target ?? "").includes(field);

/**
 * Creates a record with the next number for the year of `openedAt`. Two records created at the same moment
 * cannot share a number: the unique index rejects the second and it retries with the following number.
 */
export async function createWithNumber<T>(kind: NumberKind, openedAt: Date, create: (number: string) => Promise<T>): Promise<T> {
  const pattern = await numberFormat(kind);
  const year = riyadhYear(openedAt);
  const field = kind === "case" ? "caseNumber" : "matterNumber";
  // Each round re-reads the numbers, so a clash moves to the next free number without leaving gaps; at least
  // one of several simultaneous saves wins each round.
  for (let attempt = 0; ; attempt++) {
    const number = formatRecordNumber(pattern, year, nextSequence(pattern, year, await numbersForYear(kind, year)));
    try {
      return await create(number);
    } catch (e) {
      if (!isNumberClash(e, field) || attempt >= 9) throw e;
    }
  }
}
