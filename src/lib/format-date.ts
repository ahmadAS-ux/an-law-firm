// AN-05: dates the app writes itself, in the UI language, Gregorian, Riyadh time.
// A bare "YYYY-MM-DD" (from a date field) is a calendar day, so it is read as UTC to avoid shifting a day.
export function formatDay(value: string | Date | null | undefined, lang: string, weekday = false): string {
  if (!value) return "";
  const dayOnly = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = typeof value === "string" ? new Date(dayOnly ? value + "T00:00:00Z" : value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-SA" : "en-GB", {
    ...(weekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
    calendar: "gregory",
    timeZone: dayOnly ? "UTC" : "Asia/Riyadh",
  }).format(date);
}
