"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/contexts/language-context";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Item = { id: string; title: string; titleAr: string; message?: string | null; messageAr?: string | null; isRead: boolean; link: string | null };

export function NotificationBell() {
  const router = useRouter();
  const { lang, t } = useI18n();
  const [count, setCount] = React.useState(0);
  const [items, setItems] = React.useState<Item[]>([]);

  const load = React.useCallback(() => {
    void fetch("/api/notifications?limit=5")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setCount(d.unreadCount ?? 0);
        setItems(d.items ?? []);
      })
      .catch(() => {});
  }, []);

  // Refresh when tasks or notifications change in this tab, and every two minutes.
  React.useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("tasks-updated", refresh);
    window.addEventListener("notifications-updated", refresh);
    const timer = window.setInterval(refresh, 120000);
    return () => { window.removeEventListener("tasks-updated", refresh); window.removeEventListener("notifications-updated", refresh); window.clearInterval(timer); };
  }, [load]);

  async function open(n: Item) {
    if (!n.isRead) await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [n.id] }) }).catch(() => undefined);
    load();
    if (n.link) router.push(n.link);
  }

  return (
    <DropdownMenu onOpenChange={(o) => { if (o) load(); }}>
      <DropdownMenuTrigger
        aria-label={t("nav.notifications")}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "relative text-heritage-gold",
        )}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {count > 0 && (
          <Badge className="absolute -end-1 -top-1 h-5 min-w-5 px-1 text-[10px]">
            <bdi dir="ltr">{count > 9 ? "9+" : count}</bdi>
          </Badge>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>{t("notifications.title")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.length === 0 && (
          <div className="px-2 py-3 text-sm text-muted-foreground">
            {t("notifications.empty")}
          </div>
        )}
        {items.map((n) => (
          <DropdownMenuItem key={n.id} onClick={() => void open(n)} className={n.isRead ? "opacity-70" : "font-medium"}>
            <bdi dir="auto">{lang === "ar" ? n.messageAr || n.titleAr : n.message || n.title}</bdi>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/notifications")}>
          {t("nav.notifications")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
