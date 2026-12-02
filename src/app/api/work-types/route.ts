import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

async function handleGET() {
  const gate = await access("viewWorkTypes"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const types = await prisma.workType.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { workLogs: true } } },
  });
  return safeJson({ workTypes: types });
}

async function handlePOST(request: Request) {
  const gate = await access("manageWorkTypes"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id,"manageWorkTypes"))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const wt = await prisma.workType.create({
    data: {
      name: String(body.name ?? "Type"),
      nameAr: String(body.nameAr ?? ""),
      description: String(body.description ?? ""),
      descriptionAr: String(body.descriptionAr ?? ""),
      isActive: body.isActive !== false,
    },
  });
  await createAuditLog(user.id, "CREATE", "WorkType", wt.id, { name: wt.name });
  return safeJson({ workType: wt });
}

async function handlePUT(request: Request) {
  const gate = await access("manageWorkTypes"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id,"manageWorkTypes"))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const id = String(body.id ?? "");
  if (!id) {
    return safeJson({ error: "errors.invalid" }, { status: 400 });
  }
  const prev = await prisma.workType.findUnique({ where: { id } });
  if (!prev) {
    return safeJson({ error: "errors.notFound" }, { status: 404 });
  }
  const wt = await prisma.workType.update({
    where: { id },
    data: {
      name: body.name ?? prev.name,
      nameAr: body.nameAr ?? prev.nameAr,
      description: body.description ?? prev.description,
      descriptionAr: body.descriptionAr ?? prev.descriptionAr,
      isActive: body.isActive ?? prev.isActive,
    },
  });
  await createAuditLog(user.id, "UPDATE", "WorkType", id, {});
  return safeJson({ workType: wt });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
export const PUT=withPermissionCache(handlePUT);
