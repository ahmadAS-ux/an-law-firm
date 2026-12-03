"use client";

import * as React from "react";
import { Building2, Plus, Pencil, Trash2 } from "lucide-react";
import { useI18n } from "@/contexts/language-context";
import { localName } from "@/lib/local-name";
import { useAuth } from "@/contexts/auth-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { responseErrorText } from "@/lib/api-error";

interface DeptUser { id: string; name: string; nameAr: string; role: string }
interface Department {
  id: string;
  name: string;
  nameAr: string;
  managerId: string | null;
  manager: { id: string; name: string; nameAr: string } | null;
  users: DeptUser[];
}

export default function DepartmentsPage() {
  const { t, lang } = useI18n();
  const { can } = useAuth();
  // v0.11.0 (AN-15 C6): editing follows manageDepartments, viewing follows the settings-area permission.
  const isPartner = can("manageDepartments");

  const [departments, setDepartments] = React.useState<Department[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showAdd, setShowAdd] = React.useState(false);
  const [editId, setEditId] = React.useState<string | null>(null);
  const [form, setForm] = React.useState({ name: "", nameAr: "" });
  const [submitting, setSubmitting] = React.useState(false);
  // AN-16: deletion is confirmed in the page, not with the browser's own dialog (its buttons follow the browser language).
  const [pendingDelete, setPendingDelete] = React.useState<Department | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/departments");
      if (!res.ok) { toast.error(await responseErrorText(t, res, "errors.generic", lang), { id: "departments" }); return; }
      const data = await res.json();
      setDepartments(data.departments ?? []);
    } catch {
      toast.error(t("errors.network"), { id: "departments" });
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => { void load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sends the form; on failure the form stays open with what was typed.
  async function save(url: string, method: "POST" | "PATCH", successKey: string) {
    if (!form.name.trim() || !form.nameAr.trim()) {
      toast.error(t("settings.departments.namesRequired"), { id: "departments" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) { toast.error(await responseErrorText(t, res, "errors.generic", lang), { id: "departments" }); return; }
      toast.success(t(successKey), { id: "departments" });
      setForm({ name: "", nameAr: "" });
      setShowAdd(false);
      setEditId(null);
      void load();
    } catch {
      toast.error(t("errors.network"), { id: "departments" });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    await save("/api/departments", "POST", "settings.departments.addSuccess");
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editId) return;
    await save(`/api/departments/${editId}`, "PATCH", "settings.departments.updateSuccess");
  }

  async function handleDelete(id: string) {
    setPendingDelete(null);
    try {
      const res = await fetch(`/api/departments/${id}`, { method: "DELETE" });
      if (!res.ok) { toast.error(await responseErrorText(t, res, "errors.generic", lang), { id: "departments" }); return; }
      void load();
    } catch {
      toast.error(t("errors.network"), { id: "departments" });
    }
  }

  function startEdit(dept: Department) {
    setEditId(dept.id);
    setForm({ name: dept.name, nameAr: dept.nameAr });
    setShowAdd(false);
  }

  if (!can("systemSettings")) {
    return <p className="text-sm text-muted-foreground">{t("common.noData")}</p>;
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{t("settings.departments.title")}</h2>
        {isPartner && (
          <Button
            size="sm"
            className="bg-heritage-gold text-white hover:bg-heritage-gold/90 gap-1"
            onClick={() => { setShowAdd(true); setEditId(null); setForm({ name: "", nameAr: "" }); }}
          >
            <Plus className="w-4 h-4" />
            {t("settings.departments.add")}
          </Button>
        )}
      </div>

      {(showAdd || editId) && (
        <form
          onSubmit={editId ? handleEdit : handleAdd}
          noValidate
          className="rounded-md border border-heritage-gold/30 p-4 space-y-3 bg-muted/20"
        >
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">{t("settings.departments.name")}</label>
              <Input
                dir="ltr"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                placeholder="Corporate"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">{t("settings.departments.nameAr")}</label>
              <Input
                dir="rtl"
                value={form.nameAr}
                onChange={(e) => setForm((f) => ({ ...f, nameAr: e.target.value }))}
                required
                placeholder="الشركات"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" type="submit" disabled={submitting} className="bg-heritage-gold text-white hover:bg-heritage-gold/90">
              {t("common.save")}
            </Button>
            <Button size="sm" variant="outline" type="button" onClick={() => { setShowAdd(false); setEditId(null); }}>
              {t("common.cancel")}
            </Button>
          </div>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : departments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("common.noData")}</p>
      ) : (
        <div className="space-y-3">
          {departments.map((dept) => (
            <div
              key={dept.id}
              className="rounded-md border border-border p-4 space-y-2 bg-card"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-heritage-gold shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-sm">
                      <bdi dir="ltr">{dept.name}</bdi>
                      <span className="text-muted-foreground mx-2">·</span>
                      <span dir="rtl">{dept.nameAr}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.departments.manager")}:{" "}
                      {dept.manager
                        ? localName(dept.manager, lang)
                        : t("settings.departments.noManager")}
                    </p>
                  </div>
                </div>
                {isPartner && (
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(dept)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" aria-label={t("common.delete")} onClick={() => setPendingDelete(dept)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              {pendingDelete?.id === dept.id && (
                <div role="alertdialog" aria-label={t("settings.departments.deleteConfirm")} className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
                  <p className="text-sm flex-1">{t("settings.departments.deleteConfirm")}</p>
                  <Button size="sm" variant="destructive" onClick={() => void handleDelete(dept.id)}>{t("common.delete")}</Button>
                  <Button size="sm" variant="outline" onClick={() => setPendingDelete(null)}>{t("common.cancel")}</Button>
                </div>
              )}
              {dept.users.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {dept.users.slice(0, 8).map((u) => (
                    <Badge key={u.id} variant="secondary" className="text-[10px]">
                      {localName(u, lang)}
                    </Badge>
                  ))}
                  {dept.users.length > 8 && (
                    <Badge variant="outline" className="text-[10px]">+{dept.users.length - 8}</Badge>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
