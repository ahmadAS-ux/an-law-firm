"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select-radix";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { canUser } from "@/lib/permissions-client";
import { localName, localTitle, matchesQuery } from "@/lib/local-name";
import { apiErrorText } from "@/lib/api-error";
import { useHeaderSearch } from "@/hooks/use-header-search";

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

const STATUS_OPTIONS = ["OPEN", "ACTIVE", "CLOSED"] as const;
const PRIORITY_OPTIONS = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

type Named = { name: string; nameAr: string };
type CaseRow = {
  id: string;
  caseNumber: string;
  title: string;
  titleAr: string;
  status: string;
  priority: string;
  client: Named | null;
  assignedTo: Named | null;
  createdAt: string;
};

type SelectUser = { id: string } & Named;
type SelectClient = { id: string } & Named;

export default function CasesPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [q, setQ] = useHeaderSearch();
  const [cases, setCases] = React.useState<CaseRow[] | null>(null);
  const [open, setOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");
  const [clients, setClients] = React.useState<SelectClient[]>([]);
  const [users, setUsers] = React.useState<SelectUser[]>([]);

  const emptyForm = {
    title: "",
    titleAr: "",
    clientId: "",
    assignedToId: "",
    status: "OPEN",
    priority: "MEDIUM",
    openDate: new Date().toISOString().slice(0, 10),
  };
  const [form, setForm] = React.useState(emptyForm);

  async function loadCases() {
    const d = await fetch("/api/cases").then((r) => (r.ok ? r.json() : { cases: [] })).catch(() => ({ cases: [] }));
    setCases(d.cases ?? []);
  }

  React.useEffect(() => {
    void loadCases();
    void fetch("/api/clients").then((r) => r.json()).then((d) => setClients(d.clients ?? []));
    void fetch("/api/users/assignable").then((r) => (r.ok ? r.json() : { users: [] })).then((d) => setUsers(d.users ?? [])).catch(() => setUsers([]));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    if (!form.title.trim() && !form.titleAr.trim()) { setError(t("cases.titleRequired")); return; }
    if (!form.clientId) { setError(t("cases.clientRequired")); return; }
    if (!form.assignedToId) { setError(t("cases.assigneeRequired")); return; }
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(apiErrorText(t, res.status, data, "cases.addError", lang));
        return;
      }
      toast.success(t("cases.addSuccess"), { id: "case-saved" });
      setOpen(false);
      setForm(emptyForm);
      await loadCases();
    } catch {
      setError(t("errors.network"));
    } finally {
      setSubmitting(false);
    }
  }

  const canCreate = user ? canUser(user, "manageCases") : false;
  const shown = (cases ?? []).filter((c) =>
    matchesQuery([c.caseNumber, c.title, c.titleAr, c.client?.name, c.client?.nameAr], q),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* The header search drives this page on wider screens; phones get their own box. */}
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("cases.search")}
          aria-label={t("cases.search")}
          className="max-w-sm md:hidden"
        />
        {canCreate && (
          <Button
            className="ms-auto bg-heritage-gold text-white hover:bg-heritage-gold/90"
            onClick={() => { setError(""); setForm(emptyForm); setOpen(true); }}
          >
            {t("cases.addCase")}
          </Button>
        )}
      </div>

      {cases === null ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : shown.length === 0 ? (
        <div className="rounded-md border border-dashed border-heritage-gold/30 p-8 text-center text-sm text-muted-foreground">
          {q.trim() ? t("cases.noMatches") : canCreate ? t("cases.emptyCanAdd") : t("cases.empty")}
        </div>
      ) : (
      <div className="overflow-x-auto rounded-md border border-heritage-gold/20">
        <Table>
          <colgroup>
            <col className="w-36" />
            <col className="w-auto" />
            <col className="w-40" />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-36" />
            <col className="w-32" />
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHead>{t("cases.number")}</TableHead>
              <TableHead>{t("cases.titleColumn")}</TableHead>
              <TableHead>{t("workLog.client")}</TableHead>
              <TableHead>{t("common.status")}</TableHead>
              <TableHead>{t("common.priority")}</TableHead>
              <TableHead>{t("common.assignedTo")}</TableHead>
              <TableHead>{t("cases.dateOpened")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link className="text-heritage-gold" href={`/cases/${c.id}`}>
                    {c.caseNumber}
                  </Link>
                </TableCell>
                <TableCell><bdi dir="auto">{localTitle(c, lang)}</bdi></TableCell>
                <TableCell><bdi dir="auto">{localName(c.client, lang)}</bdi></TableCell>
                <TableCell>
                  <Badge>{t("case.status." + c.status) === "case.status." + c.status ? c.status : t("case.status." + c.status)}</Badge>
                </TableCell>
                <TableCell>{t("tasks.priority." + c.priority) === "tasks.priority." + c.priority ? c.priority : t("tasks.priority." + c.priority)}</TableCell>
                <TableCell><bdi dir="auto">{localName(c.assignedTo, lang)}</bdi></TableCell>
                <TableCell><bdi dir="ltr">{formatDate(c.createdAt)}</bdi></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("cases.addCase")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-4" noValidate>
            <p className="text-xs text-muted-foreground">{t("cases.titleHint")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="case-title-ar">{t("cases.caseTitleAr")}</Label>
                <Input
                  id="case-title-ar"
                  dir="rtl"
                  value={form.titleAr}
                  onChange={(e) => setForm((f) => ({ ...f, titleAr: e.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="case-title-en">{t("cases.caseTitle")}</Label>
                <Input
                  id="case-title-en"
                  dir="ltr"
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>{t("cases.client")} *</Label>
              <Select
                value={form.clientId}
                onValueChange={(v) => setForm((f) => ({ ...f, clientId: v ?? "" }))}
              >
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}><bdi dir="auto">{localName(c, lang)}</bdi></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label>{t("cases.assignedTo")} *</Label>
              <Select
                value={form.assignedToId}
                onValueChange={(v) => setForm((f) => ({ ...f, assignedToId: v ?? "" }))}
              >
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  {users.map((u) => (
                    <SelectItem key={u.id} value={u.id}><bdi dir="auto">{localName(u, lang)}</bdi></SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>{t("cases.status")}</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm((f) => ({ ...f, status: v ?? "OPEN" }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>{t("case.status." + s)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("cases.priority")}</Label>
                <Select
                  value={form.priority}
                  onValueChange={(v) => setForm((f) => ({ ...f, priority: v ?? "MEDIUM" }))}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((p) => (
                      <SelectItem key={p} value={p}>{t("tasks.priority." + p)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>{t("cases.openDate")}</Label>
              <Input
                type="date"
                value={form.openDate}
                onChange={(e) => setForm((f) => ({ ...f, openDate: e.target.value }))}
              />
            </div>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="bg-heritage-gold text-white hover:bg-heritage-gold/90"
              >
                {submitting ? t("common.saving") : t("common.save")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
