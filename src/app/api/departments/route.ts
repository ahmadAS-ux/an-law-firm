import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { hasPermissionDb } from "@/lib/permissions.server";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api-permissions";
import { createAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

async function handleGET() {
  const gate = await access("viewDepartments"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;

  const departments = await prisma.department.findMany({
    where: { deletedAt: null },
    include: {
      manager: { select: { id: true, name: true, nameAr: true } },
      users: { where: { isActive: true }, select: { id: true, name: true, nameAr: true, role: true } },
    },
    orderBy: { name: "asc" },
  });

  return safeJson({ departments });
}

async function handlePOST(request: NextRequest) {
  const gate = await access("manageDepartments"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;
  const user = userOrErr;

  if (!(await hasPermissionDb(user.id,"manageDepartments"))) {
    return safeJson({ error: "errors.partnerOnly" }, { status: 403 });
  }

  const { name, nameAr, managerId } = await request.json() as {
    name: string; nameAr: string; managerId?: string;
  };

  if (!name || !nameAr) {
    return safeJson({ error: "settings.departments.namesRequired" }, { status: 400 });
  }

  const dept = await prisma.department.create({
    data: { name, nameAr, managerId: managerId ?? null },
  });

  await createAuditLog(user.id, "CREATE", "Department", dept.id, { name }, null, "SYSTEM");
  return safeJson({ department: dept }, { status: 201 });
}

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
