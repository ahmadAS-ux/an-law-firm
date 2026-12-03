import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson,visibleClient} from "@/lib/api-access";
import {caseScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { requirePermission } from "@/lib/permissions.server";
import { stampAction } from "@/lib/permission-versions";

type Ctx = { params: Promise<{ id: string }> };

async function handleGET(_request: Request, ctx: Ctx) {
  const gate = await access("viewCases"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const c = await prisma.case.findUnique({
    where: { id, AND: caseScope(user,(await getPermissionSnapshot(user.id)).keys[gate.key]) },
    include: {
      client: true,
      assignedTo: true,
      createdBy: true,
      tasks: { include: { assignedTo: true } },
      workLogs: {
        take: 50,
        orderBy: { date: "desc" },
        include: { user: {include:{dbRole:true}}, workType: true },
      },
      files: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!c) {
    return safeJson({ error: "errors.notFound" }, { status: 404 });
  }
  

  const audits = await prisma.auditLog.findMany({
    where: { entityType: "Case", entityId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { user: true },
  });

  return safeJson({ case: c, audits });
}

async function handlePUT(request: Request, ctx: Ctx) {
  const gate = await access("manageCases"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { id } = await ctx.params;
  // Employees may hold manageCases (OWN) since v0.10.2: look the case up inside the edit scope, so a case
  // outside it answers 404 instead of failing later inside update().
  const manageScope = caseScope(user, gate.snapshot.keys[gate.key], "manage");
  const prev = await prisma.case.findFirst({ where: { id, AND: manageScope } });
  if (!prev) {
    return safeJson({ error: "errors.notFound" }, { status: 404 });
  }
  

  const body = await request.json().catch(() => ({}));
  let assignedToId = body.assignedToId ?? prev.assignedToId;
  if (!(await hasPermissionDb(user.id, "viewAssignableUsers", {ownerId:user.id,departmentId:user.departmentId}))) {
    if ((await hasPermissionDb(user.id, "viewAssignableUsers", {ownerId:user.id,departmentId:user.departmentId})) && user.teamId) {
      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId },
      });
      if (!assignee || assignee.teamId !== user.teamId) {
        assignedToId = prev.assignedToId;
      }
    } else {
      assignedToId = prev.assignedToId;
    }
  }

  if (body.status !== undefined && !["OPEN", "ACTIVE", "CLOSED"].includes(String(body.status))) {
    return safeJson({ error: "errors.invalid", code: "errors.invalid" }, { status: 400 });
  }
  const statusChanged =
    body.status && body.status !== prev.status ? String(body.status) : null;
  // v0.11.0 (AN-15 C1/C8): closing or reopening a case is its own permission, split from "edit cases".
  const closing = statusChanged === "CLOSED" ? "CASE_CLOSED" : statusChanged && prev.status === "CLOSED" ? "CASE_REOPENED" : null;
  if (closing) {
    const denied = await requirePermission(user, "closeCases", { ownerIds: [prev.assignedToId, prev.createdById], departmentId: prev.departmentId });
    if (denied) return denied;
  }

  const target=await prisma.user.findFirst({where:{id:assignedToId,isActive:true,deletedAt:null}});if(!target||!await hasPermissionDb(user.id,"viewAssignableUsers",{ownerId:target.id,departmentId:target.departmentId}))return safeJson({error:"errors.forbidden"},{status:403});
  if(body.clientId&&!await visibleClient(user,body.clientId))return safeJson({error:"errors.notFound"},{status:404});
  const c = await prisma.case.update({
    where: { id, AND: manageScope },
    data: {
      title: body.title ?? prev.title,
      titleAr: body.titleAr ?? prev.titleAr,
      description: body.description ?? prev.description,
      descriptionAr: body.descriptionAr ?? prev.descriptionAr,
      status: body.status ?? prev.status,
      priority: body.priority ?? prev.priority,
      closeDate:
        body.closeDate !== undefined
          ? body.closeDate
            ? new Date(body.closeDate)
            : null
          : prev.closeDate,
      assignedToId,
    },
  });

  await createAuditLog(user.id, "UPDATE", "Case", c.id, { before: prev, after: c });
  if (closing) await stampAction(prisma, { entityType: "Case", entityId: c.id, action: closing, userId: user.id, roleName: gate.snapshot.roleName, permissionKey: "closeCases" });

  if (statusChanged && c.assignedToId) {
    await prisma.notification.create({
      data: {
        userId: c.assignedToId,
        title: "Case status updated",
        titleAr: "تم تحديث حالة القضية",
        message: `Case ${c.caseNumber} is now ${c.status}`,
        messageAr: `القضية ${c.caseNumber} أصبحت ${c.status}`,
        type: "CASE_STATUS_CHANGE",
        link: `/cases/${c.id}`,
      },
    });
  }

  return safeJson({ case: c });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const PUT=withPermissionCache(handlePUT);
