"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AppSidebar } from "@/components/layout/sidebar";
import { AppHeader } from "@/components/layout/header";
import { useAuth } from "@/contexts/auth-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { useI18n } from "@/contexts/language-context";
import { mayOpen } from "@/lib/route-permissions";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useI18n();

  React.useEffect(() => {
    if (!isLoading && !user) router.replace(window.location.pathname === "/" ? "/login" : "/login?next=" + encodeURIComponent(window.location.pathname + window.location.search));
    else if (user?.mustChangePassword) router.replace("/change-password");
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-8">
        <div className="w-full max-w-md space-y-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (!user || user.mustChangePassword) return null;

  return (
    <div className="flex min-h-screen flex-row bg-background">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader />
        <main className="flex-1 overflow-auto p-4 md:p-6">
          {mayOpen(pathname, user) ? children : (
            // Opened by URL without the permission its API requires: explain instead of rendering an empty page.
            <div role="alert" className="space-y-3 rounded border p-6">
              <p>{t("common.noPermission")}</p>
              <Link href="/" className="underline">{t("common.backToDashboard")}</Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
