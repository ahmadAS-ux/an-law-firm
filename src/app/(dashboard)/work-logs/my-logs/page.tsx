"use client";

import * as React from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useI18n } from "@/contexts/language-context";
import { localName } from "@/lib/local-name";
import { CaseLabel } from "@/components/case-label";
import { formatDay } from "@/lib/format-date";

type Named = { name: string; nameAr: string };
type Log = {
  id: string;
  date: string;
  hours: number;
  isBillable: boolean;
  isApproved: boolean;
  client: Named | null;
  case: { caseNumber: string; title: string; titleAr: string } | null;
  workType: Named | null;
};

export default function MyLogsPage() {
  const { t, lang } = useI18n();
  const [logs, setLogs] = React.useState<Log[] | null>(null);

  React.useEffect(() => {
    void fetch("/api/work-logs?scope=mine")
      .then((r) => (r.ok ? r.json() : { logs: [] }))
      .then((d) => setLogs(d.logs ?? []))
      .catch(() => setLogs([]));
  }, []);

  if (logs === null) return <p className="text-sm text-muted-foreground">{t("common.loading")}</p>;
  if (logs.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-heritage-gold/30 p-8 text-center text-sm text-muted-foreground">
        {t("workLog.empty")}
      </div>
    );
  }

  const total = logs.reduce((s, l) => s + l.hours, 0);

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-md border border-heritage-gold/20">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("workLog.date")}</TableHead>
              <TableHead>{t("workLog.client")}</TableHead>
              <TableHead>{t("workLog.case")}</TableHead>
              <TableHead>{t("workLog.workType")}</TableHead>
              <TableHead>{t("workLog.hours")}</TableHead>
              <TableHead>{t("common.approved")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((l) => (
              <TableRow key={l.id}>
                <TableCell className="whitespace-nowrap">{formatDay(l.date, lang)}</TableCell>
                <TableCell><bdi dir="auto">{localName(l.client, lang)}</bdi></TableCell>
                <TableCell>{l.case ? <CaseLabel value={l.case} /> : "—"}</TableCell>
                <TableCell><bdi dir="auto">{localName(l.workType, lang)}</bdi></TableCell>
                <TableCell><bdi dir="ltr">{l.hours}</bdi></TableCell>
                <TableCell>{l.isApproved ? t("common.yes") : t("common.no")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm">{t("workLog.totalHours")}: <bdi dir="ltr">{total.toFixed(2)}</bdi></p>
    </div>
  );
}
