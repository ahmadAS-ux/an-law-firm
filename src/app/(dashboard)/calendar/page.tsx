"use client";

import * as React from "react";
import { useI18n } from "@/contexts/language-context";
import { BidiStr } from "@/components/bidi";
import { Button } from "@/components/ui/button";
import { TaskBadge, TaskLink, taskFetch, type TaskView } from "@/components/task-workflow";

// Task due-date calendar (BUG-052): Gregorian month in Riyadh time, weeks starting Sunday; agenda list on phones.
// Outlook sync arrives with the Azure move (v1.0).
const DAY = 86400000;
const riyadhKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
const keyOf = (utc: number) => new Date(utc).toISOString().slice(0, 10);
function todayRiyadh() { const [y, m] = riyadhKey(new Date().toISOString()).split("-").map(Number); return { y, m: m - 1 }; }

export default function CalendarPage() {
  const { t, lang } = useI18n();
  const locale = lang === "ar" ? "ar-SA" : "en-GB";
  const [month, setMonth] = React.useState(todayRiyadh);
  const [tasks, setTasks] = React.useState<TaskView[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Only the visible 6-week window (Riyadh midnight = 21:00 UTC the day before), so the month loads quickly.
  const windowStart = Date.UTC(month.y, month.m, 1) - new Date(Date.UTC(month.y, month.m, 1)).getUTCDay() * DAY - 3 * 3600000;
  React.useEffect(() => {
    setLoading(true);
    setError("");
    const qs = "?from=" + encodeURIComponent(new Date(windowStart).toISOString()) + "&to=" + encodeURIComponent(new Date(windowStart + 42 * DAY).toISOString());
    taskFetch(qs).then((b) => setTasks(b.tasks ?? [])).catch((e) => setError((e as Error).message)).finally(() => setLoading(false));
  }, [windowStart]);

  const byDay = React.useMemo(() => {
    const map = new Map<string, TaskView[]>();
    for (const task of tasks) {
      if (!task.dueDate || task.status === "REJECTED" || task.status === "CANCELLED") continue;
      const k = riyadhKey(task.dueDate);
      map.set(k, [...(map.get(k) ?? []), task]);
    }
    return map;
  }, [tasks]);

  const first = Date.UTC(month.y, month.m, 1);
  const start = first - new Date(first).getUTCDay() * DAY;
  const cells = Array.from({ length: 42 }, (_, i) => start + i * DAY);
  const inMonth = (utc: number) => new Date(utc).getUTCMonth() === month.m;
  const today = riyadhKey(new Date().toISOString());
  const fmtMonth = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC", calendar: "gregory" });
  const fmtWeekday = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC", calendar: "gregory" });
  const fmtDay = new Intl.NumberFormat(locale);
  const fmtLong = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC", calendar: "gregory" });
  const shift = (n: number) => setMonth(({ y, m }) => { const d = new Date(Date.UTC(y, m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const monthDays = cells.filter(inMonth).filter((c) => byDay.has(keyOf(c)));

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-heritage-gold/30 p-4 text-sm">
        <BidiStr text={t("calendar.outlookBanner")} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{t("calendar.dueTasks")}</h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => shift(-1)}>{t("calendar.prev")}</Button>
          <Button variant="outline" onClick={() => setMonth(todayRiyadh())}>{t("calendar.today")}</Button>
          <Button variant="outline" onClick={() => shift(1)}>{t("calendar.next")}</Button>
        </div>
      </div>
      <p className="text-lg font-medium">{fmtMonth.format(first)} · <BidiStr text={t("tasks.riyadh")} /></p>
      {loading ? <p>{t("tasks.loading")}</p> : error ? <p role="alert" className="text-destructive">{t(error)}</p> : (
        <>
          <div className="hidden md:grid md:grid-cols-7 md:gap-px md:overflow-hidden md:rounded md:border md:bg-border" role="grid" aria-label={fmtMonth.format(first)}>
            {cells.slice(0, 7).map((c) => <div key={"h" + c} role="columnheader" className="bg-muted p-2 text-center text-sm font-medium">{fmtWeekday.format(c)}</div>)}
            {cells.map((c) => {
              const k = keyOf(c); const list = byDay.get(k) ?? [];
              return (
                <div key={k} role="gridcell" className={"min-h-28 space-y-1 bg-background p-2 " + (inMonth(c) ? "" : "opacity-50")}>
                  <div className={"text-sm " + (k === today ? "inline-block rounded-full bg-primary px-2 text-primary-foreground" : "text-muted-foreground")}>{fmtDay.format(new Date(c).getUTCDate())}</div>
                  {list.slice(0, 3).map((task) => <div key={task.id} className="truncate text-xs"><TaskLink task={task} /></div>)}
                  {list.length > 3 && <div className="text-xs text-muted-foreground">+<bdi dir="ltr">{list.length - 3}</bdi> {t("calendar.more")}</div>}
                </div>
              );
            })}
          </div>
          <div className="space-y-3 md:hidden">
            {monthDays.length === 0 ? <p>{t("calendar.empty")}</p> : monthDays.map((c) => (
              <section key={c} className="space-y-2 rounded border p-3">
                <h3 className="font-medium">{fmtLong.format(c)}</h3>
                {(byDay.get(keyOf(c)) ?? []).map((task) => <div key={task.id} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 break-words"><TaskLink task={task} /></span><TaskBadge status={task.status} /></div>)}
              </section>
            ))}
          </div>
          {monthDays.length === 0 && <p className="hidden md:block">{t("calendar.empty")}</p>}
        </>
      )}
    </div>
  );
}
