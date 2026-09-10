import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson,visibleCase} from "@/lib/api-access";
import {workScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { Prisma } from "@prisma/client";

async function handleGET(request: Request) {
  const gate = await access("viewOwnTimeEntries"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const scope = searchParams.get("scope") ?? "mine";
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const userIdFilter = searchParams.get("userId");
  const clientId = searchParams.get("clientId");

  const where: Prisma.WorkLogWhereInput = {};
  if (from || to) {
    where.date = {};
    if (from) (where.date as { gte?: Date }).gte = new Date(from);
    if (to) (where.date as { lte?: Date }).lte = new Date(to);
  }
  if (clientId) where.clientId = clientId;

  if (scope === "mine" || false) {
    where.userId = user.id;
  } else if (userIdFilter && (await hasPermissionDb(user.id, "approveTimeEntries", {ownerId:user.id,departmentId:user.departmentId}))) {
    where.userId = userIdFilter;
  } else if (!(await hasPermissionDb(user.id, "approveTimeEntries", {ownerId:user.id,departmentId:user.departmentId}))) {
    where.userId = user.id;
  }

  const logs = await prisma.workLog.findMany({
    where:{AND:[where,workScope(user,(await getPermissionSnapshot(user.id)).keys[scope==="mine"?"viewOwnTimeEntries":"viewOthersTimeEntries"])]},
    orderBy: { date: "desc" },
    take: 200,
    include: {
      user: {include:{dbRole:true}},
      client: true,
      case: true,
      workType: true,
      approvedBy: true,
    },
  });
  return safeJson({ logs });
}

// TODO: Add Outlook calendar event creation here via Microsoft Graph API

async function handlePOST(request: Request) {
  const gate = await access("addTimeEntry"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const clientId = String(body.clientId ?? "");
  const caseId = String(body.caseId ?? "");
  const workTypeId = String(body.workTypeId ?? "");
  const hoursRaw = Number(body.hours ?? 0);
  const hours = Math.round(hoursRaw * 10) / 10;
  if (!clientId || !caseId || !workTypeId || !hours) {
    return safeJson(
      { error: "clientId, caseId, workTypeId, hours required" },
      { status: 400 },
    );
  }
  if (hours <= 0 || hours > 24 || Math.round(hours * 10) !== hours * 10) {
    return safeJson(
      { error: "hours must be a positive multiple of 0.1, max 24" },
      { status: 400 },
    );
  }

  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c || !await visibleCase(user,caseId) || c.clientId !== clientId) {
    return safeJson({ error: "Invalid case for client" }, { status: 400 });
  }

  const log = await prisma.workLog.create({
    data: {
      userId: user.id,
      clientId,
      caseId,
      workTypeId,
      hours,
      isBillable: Boolean(body.isBillable),
      date: body.date ? new Date(body.date) : new Date(),
      notes: String(body.notes ?? ""),
      notesAr: String(body.notesAr ?? ""),
    },
  });

  await createAuditLog(user.id, "CREATE", "WorkLog", log.id, { hours });

  const full = await prisma.workLog.findUnique({
    where: { id: log.id },
    include: { client: true, case: true, workType: true },
  });
  return safeJson({ log: full });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
