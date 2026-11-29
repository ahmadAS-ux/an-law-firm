"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/contexts/language-context";
import { TaskDate } from "@/components/task-workflow";

type Item = { id: string; title: string; titleAr: string; message?: string | null; messageAr?: string | null; isRead: boolean; link: string | null; createdAt: string };

export default function NotificationsPage() {
  const { lang, t } = useI18n();
  const router = useRouter();
  const [items, setItems] = React.useState<Item[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const load = React.useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/notifications");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error();
      setItems(d.items ?? []);
    } catch { setError("notifications.loadFailed"); } finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void load(); }, [load]);

  async function markRead(body: object) {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => undefined);
    window.dispatchEvent(new Event("notifications-updated"));
  }

  async function open(n: Item) {
    if (!n.isRead) await markRead({ ids: [n.id] });
    if (n.link) router.push(n.link); else void load();
  }

  const text = (n: Item) => (lang === "ar" ? { title: n.titleAr || n.title, message: n.messageAr || n.message } : { title: n.title || n.titleAr, message: n.message || n.messageAr });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t("nav.notifications")}</h1>
        {items.some((n) => !n.isRead) && (
          <Button type="button" variant="outline" onClick={async () => { await markRead({ markAll: true }); await load(); }}>
            {t("notifications.markAll")}
          </Button>
        )}
      </div>
      {loading ? (
        <p>{t("common.loading")}</p>
      ) : error ? (
        <p role="alert" className="text-destructive">{t(error)}</p>
      ) : items.length === 0 ? (
        <p>{t("notifications.empty")}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const v = text(n);
            return (
              <li key={n.id}>
                <button type="button" onClick={() => void open(n)} className={"w-full rounded border p-3 text-start hover:bg-muted " + (n.isRead ? "opacity-70" : "border-heritage-gold/60")}>
                  <span className="block font-medium"><bdi dir="auto">{v.title}</bdi></span>
                  {v.message && v.message !== v.title && <span className="block text-sm"><bdi dir="auto">{v.message}</bdi></span>}
                  <span className="block text-xs text-muted-foreground"><TaskDate value={n.createdAt} /></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
