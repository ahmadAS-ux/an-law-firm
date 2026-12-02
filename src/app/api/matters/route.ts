import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson,visibleClient} from "@/lib/api-access";
import {matterScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { Prisma } from "@prisma/client";

async function nextMatterNumber(): Promise<string> {
  const rows = await prisma.matter.findMany({ select: { matterNumber: true } });
  let max = 0;
  for (const r of rows) {
    const p = r.matterNumber.match(/MTR-2026-(\d+)/);
    if (p) max = Math.max(max, parseInt(p[1], 10));
  }
  return `MTR-2026-${String(max + 1).padStart(4, "0")}`;
}

async function handleGET(request: Request) {
  const gate = await access("viewMatterContent"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status");
  const clientId = searchParams.get("clientId");
  const departmentId = searchParams.get("departmentId");

  const where: Prisma.MatterWhereInput = { deletedAt: null };

  
  if (search) {
    where.OR = [
      { matterNumber: { contains: search.toUpperCase() } },
      { title: { contains: search } },
      { titleAr: { contains: search } },
    ];
  }
  if (status) where.status = status as Prisma.EnumMatterStatusFilter;
  if (clientId) where.clientId = clientId;
  if (departmentId) where.departmentId = departmentId;

  const matters = await prisma.matter.findMany({
    where:{AND:[where,matterScope(user,(await getPermissionSnapshot(user.id)).keys.viewMatterContent)]},
    orderBy: { createdAt: "desc" },
    include: {
      client: true,
      department: true,
      assignedTo: { select: { id: true, name: true, nameAr: true } },
      approvedBy: { select: { id: true, name: true, nameAr: true } },
    },
  });
  return safeJson({ matters });
}

async function handlePOST(request: Request) {
  const gate = await access("createMatter"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "createMatter", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const clientId = String(body.clientId ?? "");
  const departmentId = String(body.departmentId ?? "");
  if (!clientId || !departmentId) {
    return safeJson(
      { error: "matter.clientDepartmentRequired" },
      { status: 400 },
    );
  }

  if(!await visibleClient(user,clientId)||!await hasPermissionDb(user.id,"createMatter",{ownerId:user.id,departmentId}))return safeJson({error:"errors.forbidden"},{status:403});
  const matterNumber = await nextMatterNumber();
  const matter = await prisma.matter.create({
    data: {
      matterNumber,
      title: String(body.title ?? "Untitled"),
      titleAr: String(body.titleAr ?? ""),
      description: String(body.description ?? ""),
      status: "PENDING_APPROVAL",
      clientId,
      departmentId,
      assignedToId: user.id,
    },
    include: {
      client: true,
      department: true,
      assignedTo: { select: { id: true, name: true, nameAr: true } },
    },
  });

  await createAuditLog(user.id, "CREATE", "Matter", matter.id, { matterNumber });

  return safeJson({ matter });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
