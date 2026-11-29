"use client";

import * as React from "react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/contexts/language-context";
import { Button } from "@/components/ui/button";
import { TaskDate } from "@/components/task-workflow";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Row = { id: string; createdAt: string; action: string; entityType: string; entityId: string; user: { name: string; nameAr: string } | null };

export default function AuditLogPage() {
  const { can } = useAuth();
  const { t, lang } = useI18n();
  const [items, setItems] = React.useState<Row[]>([]);
  const [page, setPage] = React.useState(1);
  const [total, setTotal] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const pageSize = 20;

  React.useEffect(() => {
    if (!can("viewAuditLog")) return;
    setLoading(true);
    setError(false);
    void fetch(`/api/audit-log?page=${page}&pageSize=${pageSize}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { setItems(d.items ?? []); setTotal(d.total ?? 0); })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [can, page]);

  if (!can("viewAuditLog")) return <p>{t("tasks.forbidden")}</p>;
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">{t("nav.auditLog")}</h2>
      {loading ? <p>{t("common.loading")}</p> : error ? <p role="alert" className="text-destructive">{t("users.error.failed")}</p> : items.length === 0 ? <p>{t("common.noData")}</p> : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("common.user")}</TableHead>
                <TableHead>{t("common.action")}</TableHead>
                <TableHead>{t("common.record")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((a) => (
                <TableRow key={a.id}>
                  <TableCell><TaskDate value={a.createdAt} /></TableCell>
                  <TableCell><bdi dir="auto">{a.user ? (lang === "ar" ? a.user.nameAr || a.user.name : a.user.name) : ""}</bdi></TableCell>
                  <TableCell><bdi dir="ltr">{a.action}</bdi></TableCell>
                  <TableCell><bdi dir="ltr">{a.entityType} {a.entityId}</bdi></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Button variant="outline" disabled={page === 1 || loading} onClick={() => setPage((p) => p - 1)}>{t("tasks.previousPage")}</Button>
        <bdi dir="ltr">{page}</bdi>
        <Button variant="outline" disabled={page * pageSize >= total || loading} onClick={() => setPage((p) => p + 1)}>{t("tasks.nextPage")}</Button>
      </div>
    </div>
  );
}
