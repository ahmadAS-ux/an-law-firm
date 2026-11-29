"use client";

import * as React from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/language-context";
import { useAuth } from "@/contexts/auth-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { Briefcase, ListTodo, Clock, Bell } from "lucide-react";

export default function DashboardPage() {
  const { t, lang } = useI18n();
  const { user, can } = useAuth();
  const [failed, setFailed] = React.useState(false);
  const [data, setData] = React.useState<{
    activeCases: number;
    pendingTasks: number;
    hoursThisWeek: number;
    unreadNotifications: number;
  } | null>(null);

  React.useEffect(() => {
    void fetch("/api/dashboard/summary")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => { setData(null); setFailed(true); });
  }, []);

  if (failed) return <p role="alert" className="text-destructive">{t("dashboard.loadFailed")}</p>;
  if (!data) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground">
          <bdi dir="auto">{lang === "ar" ? user?.nameAr || user?.name : user?.name}</bdi> — {user?.roleName ? t("roles." + user.roleName) : ""}
        </p>
        {can("viewOwnTimeEntries") && <Link
          href="/work-logs"
          className={cn(
            buttonVariants(),
            "bg-heritage-gold text-near-black hover:bg-heritage-gold/90",
          )}
        >
          {t("nav.workLogs")}
        </Link>}
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="border-heritage-gold/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">{t("nav.cases")}</CardTitle>
            <Briefcase className="h-4 w-4 text-heritage-gold" />
          </CardHeader>
          <CardContent className="text-3xl font-semibold text-heritage-gold">
            {data.activeCases}
          </CardContent>
        </Card>
        <Card className="border-heritage-gold/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">{t("nav.tasks")}</CardTitle>
            <ListTodo className="h-4 w-4 text-heritage-gold" />
          </CardHeader>
          <CardContent className="text-3xl font-semibold text-heritage-gold">
            {data.pendingTasks}
          </CardContent>
        </Card>
        <Card className="border-heritage-gold/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">{t("dashboard.hours7d")}</CardTitle>
            <Clock className="h-4 w-4 text-heritage-gold" />
          </CardHeader>
          <CardContent className="text-3xl font-semibold text-heritage-gold">
            {data.hoursThisWeek.toFixed(1)}
          </CardContent>
        </Card>
        <Card className="border-heritage-gold/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-400">{t("nav.notifications")}</CardTitle>
            <Bell className="h-4 w-4 text-heritage-gold" />
          </CardHeader>
          <CardContent className="text-3xl font-semibold text-heritage-gold">
            {data.unreadNotifications}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
