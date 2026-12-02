import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function handleGET(request: Request) {
  const gate = await access("viewAuditLog"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "viewAuditLog", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"));
  const pageSize = Math.min(50, Number(searchParams.get("pageSize") ?? "20"));
  const skip = (page - 1) * pageSize;

  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip,
      take: pageSize,
      include: { user: { select: { id: true, name: true, nameAr: true } } },
    }),
    prisma.auditLog.count(),
  ]);

  return safeJson({ items, total, page, pageSize });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
