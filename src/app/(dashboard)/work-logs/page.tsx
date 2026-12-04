"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
// AN-04: the Radix select shows the chosen item's text. The Base UI one used here before showed the
// record id after a choice and was only as wide as its content.
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select-radix";
import { useI18n } from "@/contexts/language-context";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { BidiStr } from "@/components/bidi";
import { CaseLabel } from "@/components/case-label";
import { caseLabel, localName } from "@/lib/local-name";
import { apiErrorText } from "@/lib/api-error";
import { formatDay } from "@/lib/format-date";
import { fill } from "@/lib/fill";

type Named = { id: string; name: string; nameAr: string };
type CaseOption = { id: string; caseNumber: string; clientId: string; title: string; titleAr: string };

export default function WorkLogsEntryPage() {
  const { t, lang } = useI18n();
  const [clients, setClients] = React.useState<Named[]>([]);
  const [cases, setCases] = React.useState<CaseOption[]>([]);
  const [types, setTypes] = React.useState<Named[]>([]);
  const [clientId, setClientId] = React.useState("");
  const [caseId, setCaseId] = React.useState("");
  const [workTypeId, setWorkTypeId] = React.useState("");
  const [hours, setHours] = React.useState("1");
  const [billable, setBillable] = React.useState(true);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [date, setDate] = React.useState(
    () => new Date().toISOString().slice(0, 10),
  );

  React.useEffect(() => {
    const list = (url: string, key: string, set: (v: never[]) => void) =>
      void fetch(url)
        .then((r) => (r.ok ? r.json() : {}))
        .then((d: Record<string, never[] | undefined>) => set(d[key] ?? []))
        .catch(() => set([]));
    list("/api/clients", "clients", setClients);
    list("/api/cases", "cases", setCases);
    list("/api/work-types", "workTypes", setTypes);
  }, []);

  const filteredCases = React.useMemo(
    () => cases.filter((c) => !clientId || c.clientId === clientId),
    [cases, clientId],
  );
  const client = clients.find((c) => c.id === clientId);
  const legalCase = cases.find((c) => c.id === caseId);
  const shownHours = String(Math.round((parseFloat(hours) || 0) * 10) / 10);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    if (!clientId || !caseId || !workTypeId) {
      setError(t("workLog.missingFields"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/work-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          caseId,
          workTypeId,
          hours: Math.round(parseFloat(hours) * 10) / 10,
          isBillable: billable,
          date,
          notes,
          notesAr: notes,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(apiErrorText(t, res.status, body, "errors.generic", lang));
        return;
      }
      toast.success(
        <BidiStr text={fill(t("workLog.saved"), { hours: shownHours, client: localName(client, lang), case: caseLabel(legalCase, lang) })} />,
        { id: "work-log-saved" },
      );
      setHours("1");
      setNotes("");
      setDate(new Date().toISOString().slice(0, 10));
      setBillable(true);
    } catch {
      setError(t("errors.network"));
    } finally {
      setSaving(false);
    }
  }

  const segment = (on: boolean) =>
    cn(
      "flex-1 px-4 py-2 text-sm font-medium transition-colors",
      on ? "bg-heritage-gold text-near-black" : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  return (
    <form onSubmit={onSave} className="mx-auto max-w-lg space-y-5" noValidate>
      <div className="flex justify-end">
        <Link href="/work-logs/my-logs" className="text-sm text-heritage-gold hover:underline">
          {t("workLog.myLogs")}
        </Link>
      </div>

      {/* Client */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-client">{t("workLog.client")}</Label>
        <Select
          value={clientId}
          onValueChange={(v) => {
            setClientId(v ?? "");
            setCaseId("");
          }}
        >
          <SelectTrigger id="wl-client" className="w-full">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {clients.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <bdi dir="auto">{localName(c, lang)}</bdi>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Case */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-case">{t("workLog.case")}</Label>
        <Select value={caseId} onValueChange={(v) => setCaseId(v ?? "")} disabled={!clientId}>
          <SelectTrigger id="wl-case" className="w-full">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {filteredCases.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                <CaseLabel value={c} />
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {clientId && filteredCases.length === 0 && (
          <p className="text-xs text-muted-foreground">{t("workLog.noCasesForClient")}</p>
        )}
      </div>

      {/* Work type */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-type">{t("workLog.workType")}</Label>
        <Select value={workTypeId} onValueChange={(v) => setWorkTypeId(v ?? "")}>
          <SelectTrigger id="wl-type" className="w-full">
            <SelectValue placeholder="—" />
          </SelectTrigger>
          <SelectContent>
            {types.map((w) => (
              <SelectItem key={w.id} value={w.id}>
                <bdi dir="auto">{localName(w, lang)}</bdi>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Hours + Date side by side */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="wl-hours">{t("workLog.hours")}</Label>
          <Input
            id="wl-hours"
            type="number"
            step="0.1"
            min="0.1"
            max="24"
            dir="ltr"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="wl-date">{t("workLog.date")}</Label>
          <Input
            id="wl-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          {/* The date box itself follows the browser's own format; this line says the day in the UI language. */}
          <p className="text-xs text-muted-foreground">{formatDay(date, lang, true)}</p>
        </div>
      </div>

      {/* Billable toggle — two-button segment */}
      <div className="space-y-1.5">
        <Label>{t("workLog.billing")}</Label>
        <div className="flex overflow-hidden rounded-md border border-heritage-gold/30" role="group" aria-label={t("workLog.billing")}>
          <button type="button" aria-pressed={billable} onClick={() => setBillable(true)} className={segment(billable)}>
            {t("workLog.billable")}
          </button>
          <button
            type="button"
            aria-pressed={!billable}
            onClick={() => setBillable(false)}
            className={cn(segment(!billable), "border-s border-heritage-gold/30")}
          >
            {t("workLog.nonBillable")}
          </button>
        </div>
      </div>

      {/* Notes */}
      <div className="space-y-1.5">
        <Label htmlFor="wl-notes">{t("workLog.notes")}</Label>
        <Textarea
          id="wl-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          className="resize-none"
          aria-describedby="wl-notes-hint"
        />
        <p id="wl-notes-hint" className="text-xs text-muted-foreground">{t("common.workNotesHint")}</p>
      </div>

      {/* AN-04: always say where the hours go before they are saved. */}
      <p
        aria-live="polite"
        className={cn(
          "rounded-md border px-3 py-2 text-sm",
          client && legalCase ? "border-heritage-gold/40 bg-heritage-gold/5 text-foreground" : "border-dashed text-muted-foreground",
        )}
      >
        {client && legalCase ? (
          <BidiStr text={fill(t("workLog.confirm"), { hours: shownHours, client: localName(client, lang), case: caseLabel(legalCase, lang) })} />
        ) : (
          t("workLog.confirmPending")
        )}
      </p>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <Button
        type="submit"
        disabled={saving}
        className="w-full bg-heritage-gold text-near-black hover:bg-heritage-gold/90"
      >
        {saving ? t("common.saving") : t("common.save")}
      </Button>
    </form>
  );
}
