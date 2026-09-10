import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { hasPermissionDb } from "@/lib/permissions.server";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api-permissions";
import { createAuditLog } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

async function handlePATCH(request: NextRequest, ctx: Ctx) {
  const gate = await access("manageDepartments"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;
  const user = userOrErr;

  if (!(await hasPermissionDb(user.id,"manageDepartments"))) {
    return safeJson({ error: "Forbidden — Partner only" }, { status: 403 });
  }

  const { id } = await ctx.params;
  const body = await request.json() as { name?: string; nameAr?: string; managerId?: string | null };

  const dept = await prisma.department.update({
    where: { id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.nameAr !== undefined && { nameAr: body.nameAr }),
      ...(body.managerId !== undefined && { managerId: body.managerId }),
    },
  });

  await createAuditLog(user.id, "UPDATE", "Department", id, body, null, "SYSTEM");
  return safeJson({ department: dept });
}

async function handleDELETE(_request: NextRequest, ctx: Ctx) {
  const gate = await access("manageDepartments"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;
  const user = userOrErr;

  if (!(await hasPermissionDb(user.id,"manageDepartments"))) {
    return safeJson({ error: "Forbidden — Partner only" }, { status: 403 });
  }

  const { id } = await ctx.params;
  await prisma.department.update({ where: { id }, data: { deletedAt: new Date() } });
  await createAuditLog(user.id, "DELETE", "Department", id, {}, null, "SYSTEM");
  return safeJson({ ok: true });
}

export const dynamic="force-dynamic";

export const PATCH=withPermissionCache(handlePATCH);
export const DELETE=withPermissionCache(handleDELETE);
