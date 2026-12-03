import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson,visibleClient} from "@/lib/api-access";
import {caseScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { Prisma } from "@prisma/client";
import { createWithNumber } from "@/lib/record-number";

async function handleGET(request: Request) {
  const gate = await access("viewCases"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status");
  const priority = searchParams.get("priority");
  const clientId = searchParams.get("clientId");
  const assignedToId = searchParams.get("assignedToId");

  const where: Prisma.CaseWhereInput = {};
  
  if (search) {
    where.OR = [
      { caseNumber: { contains: search.toUpperCase() } },
      { title: { contains: search } },
      { titleAr: { contains: search } },
    ];
  }
  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (clientId) where.clientId = clientId;
  if (assignedToId && (await hasPermissionDb(user.id, "viewClients", {ownerId:user.id,departmentId:user.departmentId}))) {
    where.assignedToId = assignedToId;
  }

  const cases = await prisma.case.findMany({
    where:{AND:[where,caseScope(user,(await getPermissionSnapshot(user.id)).keys.viewCases)]},
    orderBy: { openDate: "desc" },
    include: { client: true, assignedTo: true, createdBy: true },
  });
  return safeJson({ cases });
}

async function handlePOST(request: Request) {
  const gate = await access("createCases"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "createCases", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));
  const clientId = String(body.clientId ?? "");
  if (!clientId) {
    return safeJson({ error: "cases.clientRequired", code: "cases.clientRequired" }, { status: 400 });
  }
  // AN-03: an English or an Arabic title is enough; status and priority come from fixed lists.
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const titleAr = typeof body.titleAr === "string" ? body.titleAr.trim() : "";
  if (!title && !titleAr) {
    return safeJson({ error: "cases.titleRequired", code: "cases.titleRequired" }, { status: 400 });
  }
  const status = String(body.status ?? "OPEN");
  const priority = String(body.priority ?? "MEDIUM");
  if (!["OPEN", "ACTIVE", "CLOSED"].includes(status) || !["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priority)) {
    return safeJson({ error: "errors.invalid", code: "errors.invalid" }, { status: 400 });
  }

  let assignedToId = String(body.assignedToId ?? user.id);
  if (!(await hasPermissionDb(user.id, "viewAssignableUsers", {ownerId:user.id,departmentId:user.departmentId}))) {
    if ((await hasPermissionDb(user.id, "viewAssignableUsers", {ownerId:user.id,departmentId:user.departmentId})) && user.teamId) {
      const assignee = await prisma.user.findUnique({
        where: { id: assignedToId },
      });
      if (!assignee || assignee.teamId !== user.teamId) {
        assignedToId = user.id;
      }
    } else {
      assignedToId = user.id;
    }
  }

  if(!await visibleClient(user,clientId))return safeJson({error:"errors.notFound"},{status:404});
  const target=await prisma.user.findFirst({where:{id:assignedToId,isActive:true,deletedAt:null}});if(!target || !await hasPermissionDb(user.id,"viewAssignableUsers",{ownerId:target.id,departmentId:target.departmentId}))return safeJson({error:"errors.forbidden"},{status:403});
  // BUG-074: the number's year is the opening date's year (Riyadh time), so it can no longer stay 2026.
  const openDate = body.openDate ? new Date(body.openDate) : new Date();
  const closeDate = body.closeDate ? new Date(body.closeDate) : null;
  if (Number.isNaN(openDate.getTime()) || (closeDate && Number.isNaN(closeDate.getTime()))) {
    return safeJson({ error: "errors.invalid", code: "errors.invalid" }, { status: 400 });
  }
  const c = await createWithNumber("case", openDate, (caseNumber) => prisma.case.create({
    data: {
      caseNumber,
      title,
      titleAr,
      description: String(body.description ?? ""),
      descriptionAr: String(body.descriptionAr ?? ""),
      status,
      priority,
      openDate,
      closeDate,
      clientId,
      assignedToId,
      createdById: user.id,
      departmentId: target.departmentId,
    },
  }));

  await createAuditLog(user.id, "CREATE", "Case", c.id, { caseNumber: c.caseNumber });

  const full = await prisma.case.findUnique({
    where: { id: c.id },
    include: { client: true, assignedTo: true },
  });
  return safeJson({ case: full });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
