"use client";

// v0.11.0 (permissions design §13.1 #3): one readable line per recorded action, e.g.
// "Closed — Sara (Employee) — 10 March 2027 — permissions version 11". Shows nothing when there are none.
import * as React from "react";
import { useI18n } from "@/contexts/language-context";
import { localName } from "@/lib/local-name";
import { formatDay } from "@/lib/format-date";
import { fill } from "@/lib/fill";

type Stamp = { entityId: string; action: string; roleName: string; permissionVersion: number; createdAt: string; user: { id: string; name: string; nameAr: string } };

export function RecordedActions({ entityType, entityId, refreshKey }: { entityType: "Case" | "Task"; entityId: string; refreshKey?: unknown }) {
  const { t, lang } = useI18n();
  const [stamps, setStamps] = React.useState<Stamp[]>([]);

  React.useEffect(() => {
    void fetch(`/api/stamps?entityType=${entityType}&entityId=${encodeURIComponent(entityId)}`)
      .then((r) => (r.ok ? r.json() : { stamps: [] }))
      .then((d: { stamps?: Stamp[] }) => setStamps(d.stamps ?? []))
      .catch(() => setStamps([]));
  }, [entityType, entityId, refreshKey]);

  if (!stamps.length) return null;
  const role = (name: string) => { const k = `roles.${name}`; const v = t(k); return v !== k ? v : name; };
  return (
    <section className="space-y-1" aria-label={t("stamp.title")}>
      <h3 className="text-sm font-medium">{t("stamp.title")}</h3>
      <ul className="space-y-1 text-xs text-muted-foreground">
        {stamps.map((s, i) => (
          <li key={i}>
            {t(`stamp.${s.action}`)} — <bdi dir="auto">{localName(s.user, lang)}</bdi> ({role(s.roleName)}) — {formatDay(s.createdAt, lang)} — {fill(t("stamp.version"), { n: String(s.permissionVersion) })}
          </li>
        ))}
      </ul>
    </section>
  );
}
