"use client";
import { useI18n } from "@/contexts/language-context";
import { localTitle, type Titled } from "@/lib/local-name";

// "CASE-NUMBER — title" laid out in the UI direction: the Latin case number and a title in either
// language are isolated, so an Arabic line does not flip to left-to-right because it starts with Latin.
export function CaseLabel({ value }: { value: (Titled & { caseNumber?: string | null }) | null | undefined }) {
  const { lang } = useI18n();
  if (!value) return null;
  const title = localTitle(value, lang);
  return (
    <span dir={lang === "ar" ? "rtl" : "ltr"}>
      {value.caseNumber && <bdi dir="ltr">{value.caseNumber}</bdi>}
      {value.caseNumber && title ? " — " : ""}
      {title && <bdi dir="auto">{title}</bdi>}
    </span>
  );
}
