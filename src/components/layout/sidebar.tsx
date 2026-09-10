"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Briefcase,
  FileText,
  ListTodo,
  Clock,
  Calendar,
  FolderOpen,
  Scale,
  BarChart3,
  ScrollText,
  GitMerge,
  Bell,
  UserCog,
  Settings,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/contexts/language-context";
import { PermissionGuard, RoleGuard } from "@/components/role-guard";
import type { Role } from "@/lib/permissions";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/auth-provider";

function BrandLogo({ size = "sidebar" }: { size?: "sidebar" | "sheet" }) {
  const [imgError, setImgError] = React.useState(false);
  if (imgError) {
    return (
      <span
        className={cn(
          "font-bold text-heritage-gold",
          size === "sidebar" ? "text-2xl" : "text-xl",
        )}
      >
        AN
      </span>
    );
  }
  return (
    <Image
      src="/logo.png"
      alt="A&N Law Firm"
      width={size === "sidebar" ? 48 : 40}
      height={size === "sidebar" ? 48 : 36}
      className="object-contain"
      onError={() => setImgError(true)}
      priority
    />
  );
}

const links = [
  { href: "/", key: "nav.dashboard", icon: LayoutDashboard, guard: null },
  { href: "/clients", key: "nav.clients", icon: Users, guard: null },
  { href: "/cases", key: "nav.cases", icon: Briefcase, guard: null },
  { href: "/matters", key: "nav.matters", icon: FileText, guard: null },
  { href: "/tasks", key: "nav.tasks", icon: ListTodo, guard: null },
  { href: "/work-logs", key: "nav.workLogs", icon: Clock, guard: null },
  { href: "/calendar", key: "nav.calendar", icon: Calendar, guard: null },
  { href: "/files", key: "nav.files", icon: FolderOpen, guard: null },
  {
    href: "/services",
    key: "nav.services",
    icon: Scale,
    guard: "role" as const,
    roles: ["SYSTEM_ADMIN"] as const,
  },
  {
    href: "/hr-reports",
    key: "nav.hrReports",
    icon: BarChart3,
    guard: "perm" as const,
    perm: "viewAllReports" as const,
  },
  {
    href: "/audit-log",
    key: "nav.auditLog",
    icon: ScrollText,
    guard: "role" as const,
    roles: ["PARTNER", "SYSTEM_ADMIN"] as const,
  },
  {
    href: "/conflict-check",
    key: "nav.conflictCheck",
    icon: GitMerge,
    guard: "role" as const,
    roles: ["PARTNER", "SYSTEM_ADMIN", "DEPARTMENT_MANAGER"] as const,
  },
  {
    href: "/notifications",
    key: "nav.notifications",
    icon: Bell,
    guard: null,
  },
  {
    href: "/users",
    key: "nav.users",
    icon: UserCog,
    guard: "perm" as const,
    perm: "manageUsers" as const,
  },
  {
    href: "/settings",
    key: "nav.settings",
    icon: Settings,
    guard: "perm" as const,
    perm: "systemSettings" as const,
  },
] as const;

function NavLink({
  href,
  label,
  Icon,
  active,
}: {
  href: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
        active
          ? "bg-heritage-gold/15 text-heritage-gold"
          : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

export function AppSidebarNav({ mobile }: { mobile?: boolean }) {
  const pathname = usePathname();
  const {user,can}=useAuth();
  const approver=!!user&&['PARTNER','ADMIN_STAFF'].includes(user.roleName??'')&&can('approveTasks');
  const [pending,setPending]=React.useState(0);
  React.useEffect(()=>{if(!approver)return;const refresh=()=>fetch('/api/tasks/approvals').then(r=>r.ok?r.json():null).then(b=>b&&setPending(b.total)).catch(()=>{});refresh();window.addEventListener('tasks-updated',refresh);const timer=setInterval(refresh,60000);return()=>{clearInterval(timer);window.removeEventListener('tasks-updated',refresh);};},[approver,pathname]);
  const { t } = useI18n();

  return (
    <div className={cn("flex flex-col gap-1", mobile ? "" : "py-2")}>
      {approver&&<NavLink href="/approvals" label={t('tasks.approvals')+' ('+pending+')'} Icon={ListTodo} active={pathname==='/approvals'}/>}
      {links.map((item) => {
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const label = t(item.key);
        const inner = (
          <NavLink
            href={item.href}
            label={label}
            Icon={item.icon}
            active={active}
          />
        );
        if (item.guard === "perm") {
          return (
            <PermissionGuard key={item.href} permission={item.perm}>
              {inner}
            </PermissionGuard>
          );
        }
        if (item.guard === "role") {
          return (
            <RoleGuard
              key={item.href}
              roles={[...(item as { roles: readonly Role[] }).roles]}
            >
              {inner}
            </RoleGuard>
          );
        }
        return <div key={item.href}>{inner}</div>;
      })}
    </div>
  );
}

export function AppSidebar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-e border-heritage-gold/20 bg-sidebar md:flex">
      <div className="flex h-14 items-center justify-center border-b border-heritage-gold/20 px-3">
        <BrandLogo size="sidebar" />
      </div>
      <div className="flex-1 overflow-y-auto px-2">
        <AppSidebarNav />
      </div>
      <div className="space-y-2 border-t border-heritage-gold/20 p-3">
        <div className="text-xs">
          <div className="truncate font-medium text-sidebar-foreground">{user?.name}</div>
          <div className="text-muted-foreground">{user?.roleName}</div>
        </div>
        <LanguageSwitcher />
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={() => void logout()}
        >
          <LogOut className="h-4 w-4" />
          {t("logout")}
        </Button>
      </div>
    </aside>
  );
}
