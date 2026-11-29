/**
 * Splits text into Arabic/neutral parts and Latin runs. A run may span several Latin words ("Microsoft 365",
 * "UTC+3", "A & B") but never ends in whitespace: a trailing space isolated inside an LTR run is drawn on the
 * wrong side in RTL and glued the next Arabic word to it (v0.10.1). Parentheses stay outside so they mirror normally.
 */
export function bidiSegments(text: string): { text: string; latin: boolean }[] {
  return text
    .split(/([A-Za-z][A-Za-z0-9.,&/@:+\-]*(?:\s+[A-Za-z0-9&][A-Za-z0-9.,&/@:+\-]*)*)/g)
    .filter((part) => part !== "")
    .map((part) => ({ text: part, latin: /^[A-Za-z]/.test(part) }));
}
