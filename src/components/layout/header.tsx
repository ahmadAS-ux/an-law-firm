"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Menu, Moon, Search, Sun } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import { useI18n } from "@/contexts/language-context";
import { AppSidebarNav } from "@/components/layout/sidebar";
import { useAuth } from "@/contexts/auth-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";

const pathTitles: Record<string, string> = {
  "/": "nav.dashboard",
  "/clients": "nav.clients",
  "/cases": "nav.cases",
  "/tasks": "nav.tasks",
  "/work-logs": "nav.workLogs",
  "/calendar": "nav.calendar",
  "/files": "nav.files",
  "/services": "nav.services",
  "/hr-reports": "nav.hrReports",
  "/audit-log": "nav.auditLog",
  "/conflict-check": "nav.conflictCheck",
  "/notifications": "nav.notifications",
  "/users": "nav.users",
  "/settings": "nav.settings",
  "/matters": "nav.matters",
};

function BrandLogo() {
  const [imgError, setImgError] = React.useState(false);
  if (imgError) {
    return <span className="text-xl font-bold text-heritage-gold">AN</span>;
  }
  return (
    <Image
      src="/logo.png"
      alt="A&N Law Firm"
      width={36}
      height={36}
      className="object-contain"
      onError={() => setImgError(true)}
      unoptimized
      priority
    />
  );
}

export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang } = useI18n();
  const { user, logout } = useAuth();
  const displayName = lang === "ar" ? user?.nameAr || user?.name : user?.name;
  // Longest matching section prefix, so sub-pages (approvals, settings tabs, work-log views) get their own title.
  const titleKey = pathname === "/approvals" ? "tasks.approvals" : pathTitles[pathname] ?? Object.entries(pathTitles).filter(([p]) => p !== "/" && pathname.startsWith(p + "/")).sort((x, y) => y[0].length - x[0].length)[0]?.[1] ?? "nav.dashboard";

  const { theme, setTheme } = useTheme();
  const [q, setQ] = React.useState("");

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    const encoded = encodeURIComponent(q.trim());
    // Pages already open listen for this event; navigation alone would not re-read the query.
    window.dispatchEvent(new CustomEvent("header-search", { detail: q.trim() }));
    if (pathname.startsWith("/settings/users")) { router.push(`/settings/users?search=${encoded}`); return; }
    if (pathname.startsWith("/cases"))     { router.push(`/cases?search=${encoded}`);     return; }
    if (pathname.startsWith("/tasks"))     { router.push(`/tasks?search=${encoded}`);     return; }
    if (pathname.startsWith("/clients"))   { router.push(`/clients?search=${encoded}`);   return; }
    if (pathname.startsWith("/work-logs")) { router.push(`/work-logs?search=${encoded}`); return; }
    if (pathname.startsWith("/files"))     { router.push(`/files?search=${encoded}`);     return; }
    if (pathname.startsWith("/users"))     { router.push(`/users?search=${encoded}`);     return; }
    // Pages without a wired search (Dashboard, Settings, Calendar, etc.) — stay put
  }

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-heritage-gold/20 bg-background/95 px-3 backdrop-blur md:px-6">
      <Sheet>
        <SheetTrigger
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "md:hidden",
          )}
          aria-label={t("header.menu")}
        >
          <Menu className="h-5 w-5" />
        </SheetTrigger>
        <SheetContent
          side="right"
          className="w-72 border-heritage-gold/20 bg-sidebar p-0"
        >
          <div className="flex h-14 items-center border-b border-heritage-gold/20 px-4">
            <BrandLogo />
          </div>
          <nav className="p-2">
            <AppSidebarNav mobile />
          </nav>
        </SheetContent>
      </Sheet>

      <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-foreground">
        {t(titleKey)}
      </h1>

      <form onSubmit={onSearch} className="hidden max-w-sm flex-1 md:flex">
        <div className="relative w-full">
          <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("common.search")}
            aria-label={t("common.search")}
            className="bg-background/50 ps-8"
          />
        </div>
      </form>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label={t("header.toggleTheme")}
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>
      <LanguageSwitcher compact />
      <NotificationBell />

      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            buttonVariants({ variant: "ghost" }),
            "gap-2 px-1 outline-none",
          )}
          aria-label={t("header.account")}
        >
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-heritage-gold/20 text-heritage-gold">
              {user?.name?.slice(0, 2).toUpperCase() ?? "AN"}
            </AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <div className="font-medium"><bdi dir="auto">{displayName}</bdi></div>
              <div className="text-xs text-muted-foreground">{user?.roleName ? t("roles." + user.roleName) : null}</div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push("/settings")}>
            {t("nav.settings")}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => void logout()}>
            {t("logout")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
