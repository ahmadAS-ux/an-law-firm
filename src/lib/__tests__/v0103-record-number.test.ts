import { describe, expect, it } from "vitest";
import {
  DEFAULT_NUMBER_FORMATS,
  formatRecordNumber,
  isValidNumberFormat,
  nextSequence,
  riyadhYear,
  sequenceOf,
} from "../record-number";

describe("v0.10.3 BUG-074 — case and matter numbers", () => {
  it("defaults keep the style used so far", () => {
    expect(formatRecordNumber(DEFAULT_NUMBER_FORMATS.case, 2026, 7)).toBe("AN-2026-0007");
    expect(formatRecordNumber(DEFAULT_NUMBER_FORMATS.matter, 2026, 12)).toBe("MTR-2026-0012");
  });

  it("the year is Riyadh's: 22:00 UTC on 31 December is already next year", () => {
    expect(riyadhYear(new Date("2026-12-31T20:59:59Z"))).toBe(2026);
    expect(riyadhYear(new Date("2026-12-31T21:00:00Z"))).toBe(2027);
    expect(riyadhYear(new Date("2027-01-01"))).toBe(2027); // a date picked as 1 January
    expect(riyadhYear(new Date("2026-12-31"))).toBe(2026);
  });

  it("the sequence restarts each year and ignores other years and formats", () => {
    const existing = ["AN-2026-0001", "AN-2026-0042", "AN-2027-0003", "2027/0099", "MTR-2027-0050", "AN-2027-12345"];
    expect(nextSequence(DEFAULT_NUMBER_FORMATS.case, 2026, existing)).toBe(43);
    expect(nextSequence(DEFAULT_NUMBER_FORMATS.case, 2027, existing)).toBe(12346); // past 9999 the number just grows
    expect(nextSequence(DEFAULT_NUMBER_FORMATS.case, 2028, existing)).toBe(1);
    expect(nextSequence("{YYYY}/{NNNN}", 2027, existing)).toBe(100);
    expect(formatRecordNumber(DEFAULT_NUMBER_FORMATS.case, 2027, 1)).toBe("AN-2027-0001");
  });

  it("reads a number back only when it fits the pattern exactly", () => {
    expect(sequenceOf("AN-{YYYY}-{NNNN}", 2027, "AN-2027-0042")).toBe(42);
    expect(sequenceOf("AN-{YYYY}-{NNNN}", 2027, "XAN-2027-0042")).toBeNull();
    expect(sequenceOf("AN-{YYYY}-{NNNN}", 2027, "AN-2027-42")).toBeNull();
    expect(sequenceOf("{NNN}/{YYYY}", 2027, "005/2027")).toBe(5);
  });

  it("only plain patterns with one year and one sequence are accepted (bad values fall back to the default)", () => {
    for (const ok of ["AN-{YYYY}-{NNNN}", "{YYYY}/{NNNN}", "{NNN}/{YYYY}", "Case {YYYY}.{NNNNN}"]) expect([ok, isValidNumberFormat(ok)]).toEqual([ok, true]);
    for (const bad of ["AN-{NNNN}", "AN-{YYYY}", "{YYYY}{YYYY}-{NN}", "AN-{YYYY}-{NN}-{NN}", "<b>{YYYY}-{NN}</b>", "", 42, null, "A".repeat(41) + "{YYYY}{N}"]) {
      expect([bad, isValidNumberFormat(bad)]).toEqual([bad, false]);
    }
  });
});
