"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { localName, localTitle } from "@/lib/local-name";
import { apiErrorText } from "@/lib/api-error";
import { RecordedActions } from "@/components/recorded-actions";

type Named = { name: string; nameAr: string };
type CaseDetail = {
  case: {
    caseNumber: string;
    title: string;
    titleAr: string;
    status: string;
    priority: string;
    client: ({ id: string } & Named) | null;
    assignedTo: Named | null;
    tasks: { id: string; title: string; titleAr: string }[];
  };
};

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { can } = useAuth();
  const [data, setData] = React.useState<CaseDetail | null>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => {
    void fetch(`/api/cases/${id}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) setError(apiErrorText(t, r.status, body, "errors.generic", lang));
        else { setError(""); setData(body); }
      })
      .catch(() => setError(t("errors.network")));
  }, [id, t, lang]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function setActive() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/cases/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ACTIVE" }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(apiErrorText(t, res.status, body, "errors.generic", lang), { id: "case-status" });
      else toast.success(t("cases.statusUpdated"), { id: "case-status" });
      load();
    } finally {
      setBusy(false);
    }
  }

  if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
  if (!data?.case) return <div className="text-muted-foreground">{t("common.loading")}</div>;

  const c = data.case;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-semibold text-heritage-gold"><bdi dir="ltr">{c.caseNumber}</bdi></h2>
        <Badge>{t("case.status." + c.status)}</Badge>
        <Badge variant="outline">{t("tasks.priority." + c.priority)}</Badge>
      </div>
      <h3 className="text-lg"><bdi dir="auto">{localTitle(c, lang)}</bdi></h3>
      {c.client && (
        <p>
          <span className="text-muted-foreground">{t("cases.client")}: </span>
          <Link href={`/clients/${c.client.id}`} className="text-heritage-gold">
            <bdi dir="auto">{localName(c.client, lang)}</bdi>
          </Link>
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        {t("cases.assignedTo")}: <bdi dir="auto">{localName(c.assignedTo, lang)}</bdi>
      </p>
      <section className="space-y-2">
        <h3 className="font-semibold">{t("nav.tasks")}</h3>
        {c.tasks.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("cases.noTasks")}</p>
        ) : (
          <ul className="list-inside list-disc text-sm">
            {c.tasks.map((x) => (
              <li key={x.id}>
                <Link href={`/tasks/${x.id}`} className="text-heritage-gold">
                  <bdi dir="auto">{localTitle(x, lang)}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {can("manageCases") && c.status !== "ACTIVE" && (c.status !== "CLOSED" || can("closeCases")) && (
        <div className="flex gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void setActive()}>
            {busy ? t("common.saving") : t("cases.setActive")}
          </Button>
        </div>
      )}
      {/* v0.11.0: who closed or reopened the case, their role then and the permission version. */}
      <RecordedActions entityType="Case" entityId={id} refreshKey={c.status} />
    </div>
  );
}
