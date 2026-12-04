"use client";

import * as React from "react";
import { FileIcon } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TaskDate, TaskSelect, personName, type Person } from "@/components/task-workflow";
import { cn } from "@/lib/utils";
import { apiErrorKey, apiErrorText } from "@/lib/api-error";

type FileRow = { id: string; name: string; originalName: string; size: number; version: number; createdAt: string; caseId: string | null; uploadedBy: Person | null; case: { caseNumber: string; title: string; titleAr: string; client: { name: string; nameAr: string } | null } | null };
type CaseOption = { id: string; caseNumber: string; title: string; titleAr: string };
const ACCEPT = ".pdf,.docx,.xlsx,.jpg,.jpeg,.png,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg,image/png";
// AN-16: failures are turned into text by apiErrorKey / apiErrorText (src/lib/api-error.ts).
const size = (bytes: number) => (bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB");

export default function FilesPage() {
  const { t, lang } = useI18n();
  const { can } = useAuth();
  const [files, setFiles] = React.useState<FileRow[]>([]);
  const [uploadsEnabled, setUploadsEnabled] = React.useState(true);
  const [uploadsNotice, setUploadsNotice] = React.useState("files.disabled");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [cases, setCases] = React.useState<CaseOption[]>([]);
  const [caseId, setCaseId] = React.useState("");
  const [chosen, setChosen] = React.useState<File | null>(null);
  const [uploadError, setUploadError] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [toDelete, setToDelete] = React.useState<FileRow | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [query, setQuery] = React.useState("");
  React.useEffect(() => { const q = new URLSearchParams(window.location.search).get("search"); if (q) setQuery(q); }, []);
  React.useEffect(()=>{const on=(e:Event)=>setQuery(String((e as CustomEvent).detail??""));window.addEventListener("header-search",on);return()=>window.removeEventListener("header-search",on);},[]);
  const caseLabel = (c: { caseNumber: string; title: string; titleAr: string }) => `${c.caseNumber} — ${lang === "ar" ? c.titleAr || c.title : c.title || c.titleAr}`;

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const r = await fetch("/api/files");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error();
      setFiles(d.files ?? []);
      setUploadsEnabled(d.uploadsEnabled !== false);
      if (typeof d.uploadsNotice === "string") setUploadsNotice(d.uploadsNotice);
    } catch { setError("files.loadFailed"); } finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);
  React.useEffect(() => {
    if (!can("uploadFiles")) return;
    void fetch("/api/cases").then((r) => (r.ok ? r.json() : { cases: [] })).then((d) => setCases(d.cases ?? [])).catch(() => setCases([]));
  }, [can]);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!caseId || !chosen) { setUploadError("files.error.required"); return; }
    setBusy(true);
    setUploadError("");
    try {
      const body = new FormData();
      body.set("caseId", caseId);
      body.set("file", chosen);
      const r = await fetch("/api/files", { method: "POST", body });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setUploadError(apiErrorKey(r.status, d, "files.error.failed")); if (d.error === "files.storageNotDurable" || d.error === "files.disabled") { setUploadsEnabled(false); setUploadsNotice(d.error); } return; }
      toast.success(t("files.uploaded"));
      setChosen(null);
      if (inputRef.current) inputRef.current.value = "";
      await load();
    } catch { setUploadError("errors.network"); } finally { setBusy(false); }
  }

  async function remove(file: FileRow) {
    let r: Response;
    try { r = await fetch(`/api/files/${file.id}`, { method: "DELETE" }); } catch { toast.error(t("errors.network"), { id: "file-delete" }); return; }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { toast.error(apiErrorText(t, r.status, d, "files.error.failed", lang), { id: "file-delete" }); return; }
    toast.success(t("files.deleted"));
    await load();
  }

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-semibold">{t("nav.files")}</h2>
      {can("uploadFiles") && (
        <section className="space-y-3 rounded border p-4">
          <h2 className="text-lg font-semibold">{t("files.upload")}</h2>
          {!uploadsEnabled ? (
            <p role="status" className="rounded border border-heritage-gold/50 p-3">{t(uploadsNotice)}</p>
          ) : cases.length === 0 ? (
            <p>{t("files.noCases")}</p>
          ) : (
            <form className="grid gap-3 md:grid-cols-2" onSubmit={upload}>
              <TaskSelect label={t("files.case")} value={caseId} onChange={setCaseId} items={cases.map((c) => ({ value: c.id, label: caseLabel(c) }))} />
              <label className="block space-y-1">
                <span><bdi dir="auto">{t("files.chooseFile")}</bdi></span>
                <input ref={inputRef} type="file" accept={ACCEPT} onChange={(e) => setChosen(e.target.files?.[0] ?? null)} className="block w-full rounded border bg-background p-2 text-sm" />
              </label>
              {uploadError && <p role="alert" className="text-destructive md:col-span-2">{t(uploadError)}</p>}
              <div className="md:col-span-2"><Button type="submit" disabled={busy}>{busy ? t("files.uploading") : t("files.upload")}</Button></div>
            </form>
          )}
        </section>
      )}
      {loading ? (
        <p>{t("common.loading")}</p>
      ) : error ? (
        <p role="alert" className="text-destructive">{t(error)}</p>
      ) : files.length === 0 ? (
        <p>{t("files.empty")}</p>
      ) : (
        <>
        <label className="block max-w-md space-y-1"><span>{t("files.search")}</span><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className="block w-full rounded border bg-background p-2" /></label>
        <ul className="space-y-3">
          {files.filter((f) => { const q = query.trim().toLowerCase(); return !q || [f.originalName, f.name, f.case?.caseNumber, f.case?.title, f.case?.titleAr, f.case?.client?.name, f.case?.client?.nameAr].some((v) => (v ?? "").toLowerCase().includes(q)); }).map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-4">
              <div className="flex min-w-0 items-start gap-3">
                <FileIcon className="mt-1 h-6 w-6 shrink-0 text-heritage-gold" aria-hidden="true" />
                <div className="min-w-0 space-y-1">
                  <p className="break-all font-medium"><bdi dir="auto">{f.originalName || f.name}</bdi>{f.version > 1 && <bdi dir="ltr"> (v{f.version})</bdi>}</p>
                  <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {f.case && <span>{t("files.case")}: <bdi dir="auto">{caseLabel(f.case)}</bdi></span>}
                    {f.case?.client && <span>{t("tasks.client")}: <bdi dir="auto">{lang === "ar" ? f.case.client.nameAr || f.case.client.name : f.case.client.name || f.case.client.nameAr}</bdi></span>}
                    <span>{t("files.size")}: <bdi dir="ltr">{size(f.size)}</bdi></span>
                    {f.uploadedBy && <span>{t("files.uploadedBy")}: {personName(f.uploadedBy, lang)}</span>}
                    <span>{t("files.uploadedAt")}: <TaskDate value={f.createdAt} /></span>
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <a href={`/api/files/${f.id}/download`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>{t("files.download")}</a>
                {can("deleteFiles") && <Button variant="destructive" size="sm" onClick={() => setToDelete(f)}>{t("files.delete")}</Button>}
              </div>
            </li>
          ))}
        </ul>
        </>
      )}
      <ConfirmDialog open={!!toDelete} title={t("files.deleteConfirmTitle")} body={t("files.deleteConfirmBody")} confirmLabel={t("files.delete")} onClose={() => setToDelete(null)} onConfirm={async () => { if (toDelete) await remove(toDelete); }} />
    </div>
  );
}
