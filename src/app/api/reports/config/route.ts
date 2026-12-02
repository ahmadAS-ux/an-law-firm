import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { hasPermissionDb } from "@/lib/permissions.server";

export const dynamic = "force-dynamic";

async function handleGET() {
  const gate = await access("viewWorkTypes"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !user.isActive) return safeJson({ error: "errors.sessionExpired" }, { status: 401 });

  const cfg = await prisma.reportConfig.findUnique({ where: { id: "default" } });
  return safeJson(cfg ?? { id: "default" });
}

async function handlePATCH(request: Request) {
  const gate = await access("systemSettings"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !user.isActive) return safeJson({ error: "errors.sessionExpired" }, { status: 401 });

  const allowed = await hasPermissionDb(user.id, "systemSettings");
  if (!allowed) return safeJson({ error: "errors.forbidden" }, { status: 403 });

  const body = await request.json();
  const {
    workweekDays,
    standardHoursPerDay,
    targetHoursPartner,
    targetHoursManager,
    targetHoursEmployee,
    targetHoursAdminStaff,
    targetHoursAccountant,
    lateEntryThresholdDays,
  } = body;

  const cfg = await prisma.reportConfig.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      ...(workweekDays !== undefined && { workweekDays }),
      ...(standardHoursPerDay !== undefined && { standardHoursPerDay }),
      ...(targetHoursPartner !== undefined && { targetHoursPartner }),
      ...(targetHoursManager !== undefined && { targetHoursManager }),
      ...(targetHoursEmployee !== undefined && { targetHoursEmployee }),
      ...(targetHoursAdminStaff !== undefined && { targetHoursAdminStaff }),
      ...(targetHoursAccountant !== undefined && { targetHoursAccountant }),
      ...(lateEntryThresholdDays !== undefined && { lateEntryThresholdDays }),
    },
    update: {
      ...(workweekDays !== undefined && { workweekDays }),
      ...(standardHoursPerDay !== undefined && { standardHoursPerDay }),
      ...(targetHoursPartner !== undefined && { targetHoursPartner }),
      ...(targetHoursManager !== undefined && { targetHoursManager }),
      ...(targetHoursEmployee !== undefined && { targetHoursEmployee }),
      ...(targetHoursAdminStaff !== undefined && { targetHoursAdminStaff }),
      ...(targetHoursAccountant !== undefined && { targetHoursAccountant }),
      ...(lateEntryThresholdDays !== undefined && { lateEntryThresholdDays }),
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "UPDATE_REPORT_CONFIG",
      entityType: "ReportConfig",
      entityId: "default",
      category: "SYSTEM",
      details: JSON.stringify(body),
    },
  });

  return safeJson(cfg);
}

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
