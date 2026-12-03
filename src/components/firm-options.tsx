"use client";

// v0.11.0 (permissions design §3, §6): the "Firm options" tab — settings for the whole firm, not per role.
// Level A: case and matter numbering (format with a live example, yearly restart) and the System Admin
// task-details switch, which moved here from the permissions matrix.
import * as React from "react";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { Button } from "@/components/ui/button";
import { TaskContextSetting } from "@/components/task-context-setting";
import { apiErrorText, responseErrorText } from "@/lib/api-error";
import { fill } from "@/lib/fill";
import { formatRecordNumber, riyadhYear, type NumberKind } from "@/lib/record-number-format";

type Numbering = Record<NumberKind, { format: string; yearly: boolean; presets: string[] }>;

export function FirmOptions() {
  const { t, lang } = useI18n();
  const { can } = useAuth();
  const [numbering, setNumbering] = React.useState<Numbering | null>(null);
  const [draft, setDraft] = React.useState<Numbering | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{ ok: boolean; text: string } | null>(null);
  const year = riyadhYear(new Date());

  React.useEffect(() => {
    void fetch("/api/firm-options")
      .then(async (r) => {
        if (!r.ok) { setMessage({ ok: false, text: await responseErrorText(t, r, "errors.generic", lang) }); return; }
        const d = (await r.json()) as { numbering: Numbering };
        setNumbering(d.numbering);
        setDraft(d.numbering);
      })
      .catch(() => setMessage({ ok: false, text: t("errors.network") }));
  }, [t, lang]);

  const changed = !!numbering && !!draft && JSON.stringify(numbering) !== JSON.stringify(draft);

  async function save() {
    if (!draft || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      const r = await fetch("/api/firm-options", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numbering: { case: { format: draft.case.format, yearly: draft.case.yearly }, matter: { format: draft.matter.format, yearly: draft.matter.yearly } } }),
      });
      const b = await r.json().catch(() => ({}));
      if (!r.ok) { setMessage({ ok: false, text: apiErrorText(t, r.status, b, "errors.generic", lang) }); return; }
      setNumbering(b.numbering);
      setDraft(b.numbering);
      setMessage({ ok: true, text: t("firm.saved") });
    } catch {
      setMessage({ ok: false, text: t("errors.network") });
    } finally {
      setSaving(false);
    }
  }

  const put = (kind: NumberKind, patch: Partial<Numbering[NumberKind]>) => setDraft((d) => (d ? { ...d, [kind]: { ...d[kind], ...patch } } : d));

  return (
    <div className="space-y-4">
      <section className="rounded-md border border-border bg-card p-4 space-y-4" aria-labelledby="firm-numbering">
        <h4 id="firm-numbering" className="font-medium">{t("firm.numbering")}</h4>
        <p className="text-xs text-muted-foreground">{t("firm.formatHelp")}</p>
        {!draft ? <p className="text-sm text-muted-foreground">{t("common.loading")}</p> : (["case", "matter"] as const).map((kind) => (
          <div key={kind} className="space-y-2">
            <label className="block text-sm">
              <span>{t(kind === "case" ? "firm.caseFormat" : "firm.matterFormat")}</span>
              <select className="mt-1 block w-full max-w-xs rounded-md border border-border bg-background p-2" value={draft[kind].format} disabled={!can("systemSettings")}
                onChange={(e) => put(kind, { format: e.target.value })}>
                {draft[kind].presets.map((p) => <option key={p} value={p}>{formatRecordNumber(p, year, 1)}</option>)}
              </select>
            </label>
            <p className="text-xs text-muted-foreground">{fill(t("firm.example"), { example: "" })}<bdi dir="ltr">{formatRecordNumber(draft[kind].format, year, 1)}</bdi></p>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={draft[kind].yearly} disabled={!can("systemSettings")} onChange={(e) => put(kind, { yearly: e.target.checked })} />
              <span>
                {t("firm.yearlyRestart")}
                <span className="block text-xs text-muted-foreground">{t("firm.yearlyRestartHelp")}</span>
              </span>
            </label>
          </div>
        ))}
        {message && <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-emerald-700 dark:text-emerald-400" : "text-sm text-destructive"}>{message.text}</p>}
        <Button size="sm" disabled={!changed || saving} onClick={() => void save()} className="bg-heritage-gold text-near-black hover:bg-heritage-gold/90">
          {saving ? t("common.saving") : t("firm.save")}
        </Button>
      </section>

      <section className="rounded-md border border-border bg-card p-4 space-y-2" aria-labelledby="firm-tasks">
        <h4 id="firm-tasks" className="font-medium">{t("firm.tasksContext")}</h4>
        <TaskContextSetting />
      </section>
    </div>
  );
}
