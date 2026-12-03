// BUG-074 (v0.10.3): case and matter numbers come from a firm option, not from code.
// The pattern helpers live in record-number-format.ts (no database access, usable on screens); this file adds the
// stored firm options and the creation retry. Default = the style used so far, so existing numbers never change.
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_NUMBER_FORMATS,
  NUMBER_FORMAT_KEYS,
  NUMBER_YEARLY_KEYS,
  formatRecordNumber,
  isValidNumberFormat,
  nextSequence,
  riyadhYear,
  type NumberKind,
} from "@/lib/record-number-format";

export * from "@/lib/record-number-format";

export async function numberFormat(kind: NumberKind): Promise<string> {
  const flag = await prisma.systemFlag.findUnique({ where: { key: NUMBER_FORMAT_KEYS[kind] } }).catch(() => null);
  return isValidNumberFormat(flag?.value) ? flag.value : DEFAULT_NUMBER_FORMATS[kind];
}

/** v0.11.0 firm option: restart the count each year (default) or keep counting across years. */
export async function numberYearly(kind: NumberKind): Promise<boolean> {
  const flag = await prisma.systemFlag.findUnique({ where: { key: NUMBER_YEARLY_KEYS[kind] } }).catch(() => null);
  return flag?.value !== "off";
}

async function existingNumbers(kind: NumberKind, year: number | null): Promise<string[]> {
  // Deleted records keep their numbers, so they are included: a number is never reused.
  const where = year === null ? {} : { contains: String(year) };
  if (kind === "case") return (await prisma.case.findMany({ where: year === null ? {} : { caseNumber: where }, select: { caseNumber: true } })).map((r) => r.caseNumber);
  return (await prisma.matter.findMany({ where: year === null ? {} : { matterNumber: where }, select: { matterNumber: true } })).map((r) => r.matterNumber);
}

const isNumberClash = (e: unknown, field: string) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && JSON.stringify(e.meta?.target ?? "").includes(field);

/**
 * Creates a record with the next number for the year of `openedAt`. Two records created at the same moment
 * cannot share a number: the unique index rejects the second and it retries with the following number.
 */
export async function createWithNumber<T>(kind: NumberKind, openedAt: Date, create: (number: string) => Promise<T>): Promise<T> {
  const [pattern, yearly] = await Promise.all([numberFormat(kind), numberYearly(kind)]);
  const year = riyadhYear(openedAt);
  const field = kind === "case" ? "caseNumber" : "matterNumber";
  // Each round re-reads the numbers, so a clash moves to the next free number without leaving gaps; at least
  // one of several simultaneous saves wins each round.
  for (let attempt = 0; ; attempt++) {
    const seq = nextSequence(pattern, yearly ? year : null, await existingNumbers(kind, yearly ? year : null));
    try {
      return await create(formatRecordNumber(pattern, year, seq));
    } catch (e) {
      if (!isNumberClash(e, field) || attempt >= 9) throw e;
    }
  }
}
