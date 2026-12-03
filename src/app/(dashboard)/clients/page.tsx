"use client";

import * as React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { localName } from "@/lib/local-name";
import { apiErrorText } from "@/lib/api-error";
import { validateClientInput } from "@/lib/client-input";
import { useHeaderSearch } from "@/hooks/use-header-search";

type ClientRow = {
  id: string;
  name: string;
  nameAr: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  _count: { cases: number };
};

const EMPTY_FORM = { name: "", nameAr: "", email: "", phone: "" };

export default function ClientsPage() {
  const { lang, t } = useI18n();
  const { can } = useAuth();
  const canAdd = can("createClients");
  const [q, setQ] = useHeaderSearch();
  const [clients, setClients] = React.useState<ClientRow[] | null>(null);
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [formError, setFormError] = React.useState("");
  const [form, setForm] = React.useState(EMPTY_FORM);

  const load = React.useCallback(() => {
    const p = new URLSearchParams();
    if (q.trim()) p.set("search", q.trim());
    void fetch(`/api/clients?${p.toString()}`)
      .then((r) => (r.ok ? r.json() : { clients: [] }))
      .then((d) => setClients(d.clients ?? []))
      .catch(() => setClients([]));
  }, [q]);

  React.useEffect(() => {
    load();
  }, [load]);

  function openForm() {
    setForm(EMPTY_FORM);
    setFormError("");
    setOpen(true);
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const check = validateClientInput(form);
    if (!check.ok) {
      setFormError(t(check.code));
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(check.data),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(apiErrorText(t, res.status, body, "errors.generic", lang));
        return;
      }
      toast.success(t("clients.addSuccess"), { id: "client-saved" });
      setOpen(false);
      load();
    } catch {
      setFormError(t("errors.network"));
    } finally {
      setSaving(false);
    }
  }

  const set = (key: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* The header search drives this page on wider screens; phones get their own box. */}
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("clients.search")}
          aria-label={t("clients.search")}
          className="max-w-sm md:hidden"
        />
        {canAdd && (
          <Button
            type="button"
            className="ms-auto bg-heritage-gold text-near-black hover:bg-heritage-gold/90"
            onClick={openForm}
          >
            <Plus className="me-1 h-4 w-4" />
            {t("clients.add")}
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("clients.add")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={onCreate} className="space-y-3" noValidate autoComplete="off">
            <p className="text-xs text-muted-foreground">{t("clients.nameHint")}</p>
            <div className="space-y-1">
              <Label htmlFor="client-name-ar">{t("common.nameAr")}</Label>
              <Input id="client-name-ar" dir="rtl" value={form.nameAr} onChange={set("nameAr")} maxLength={200} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-name-en">{t("clients.nameEn")}</Label>
              <Input id="client-name-en" dir="ltr" value={form.name} onChange={set("name")} maxLength={200} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-email">{t("auth.email")}</Label>
              {/* autoComplete off: browsers were filling in the signed-in user's own address. */}
              <Input id="client-email" name="client-contact-email" type="email" dir="ltr" autoComplete="off" value={form.email} onChange={set("email")} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="client-phone">{t("common.phone")}</Label>
              <Input id="client-phone" name="client-contact-phone" type="tel" inputMode="tel" dir="ltr" autoComplete="off" value={form.phone} onChange={set("phone")} />
            </div>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <Button type="submit" disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {clients === null ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : clients.length === 0 ? (
        <div className="rounded-md border border-dashed border-heritage-gold/30 p-8 text-center text-sm text-muted-foreground">
          {q.trim() ? t("clients.noMatches") : canAdd ? t("clients.emptyCanAdd") : t("clients.empty")}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-heritage-gold/20">
          <Table dir={lang === "ar" ? "rtl" : "ltr"}>
            <TableHeader>
              <TableRow>
                <TableHead className="text-start">{t("common.name")}</TableHead>
                <TableHead className="text-start">{t("common.phone")}</TableHead>
                <TableHead className="text-start">{t("auth.email")}</TableHead>
                <TableHead className="text-start">{t("clients.casesCount")}</TableHead>
                <TableHead className="text-start">{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {clients.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <Link href={`/clients/${c.id}`} className="text-heritage-gold hover:underline">
                      <bdi dir="auto">{localName(c, lang)}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell><bdi dir="ltr">{c.phone}</bdi></TableCell>
                  <TableCell><bdi dir="ltr">{c.email}</bdi></TableCell>
                  <TableCell>{c._count.cases}</TableCell>
                  <TableCell>
                    <Badge variant={c.isActive ? "default" : "secondary"}>
                      {c.isActive ? t("status.active") : t("status.inactive")}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
