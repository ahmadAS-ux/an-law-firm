import * as React from "react";
import { bidiSegments } from "@/lib/bidi-segments";
export { bidiSegments } from "@/lib/bidi-segments";

/** Wrap an English/LTR fragment inside Arabic text */
export function LTR({ children }: { children: React.ReactNode }) {
  return (
    <bdi dir="ltr" style={{ unicodeBidi: "isolate" }}>
      {children}
    </bdi>
  );
}

/** Wrap an Arabic/RTL fragment inside English text */
export function RTL({ children }: { children: React.ReactNode }) {
  return (
    <bdi dir="rtl" style={{ unicodeBidi: "isolate" }}>
      {children}
    </bdi>
  );
}

/**
 * Renders a mixed Arabic+English string correctly.
 *
 * Splits the string on Latin runs and wraps each Latin segment in
 * <bdi dir="ltr"> so the browser BiDi algorithm doesn't scramble word order.
 *
 * Use this for ANY Arabic i18n string that contains English words,
 * brand names, numbers with units, or technical terms.
 *
 * Example:
 *   <BidiStr text={t("login.devMode")} />
 *   → "وضع التطوير — تسجيل الدخول عبر <bdi>Microsoft</bdi> قريباً"
 */
export function BidiStr({ text }: { text: string }) {
  const parts = bidiSegments(text);
  return (
    <>
      {parts.map(({ text: part, latin }, i) =>
        latin ? (
          <bdi key={i} dir="ltr" style={{ unicodeBidi: "isolate" }}>
            {part}
          </bdi>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}
