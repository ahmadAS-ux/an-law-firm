"use client";

import * as React from "react";
import { useAuth } from "@/contexts/auth-provider";
import type { Role } from "@/lib/permissions";
import {canUser} from "@/lib/permissions-client";

export function RoleGuard({
  roles,
  children,
}: {
  roles: Role[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.roleName as Role)) return null;
  return <>{children}</>;
}

export function PermissionGuard({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !canUser(user, permission)) return null;
  return <>{children}</>;
}
