import {withPermissionCache} from "@/lib/permissions.server";
import {workScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function handleGET(request: Request) {
  const signed=await getCurrentUser();if(!signed)return safeJson({error:"errors.sessionExpired"},{status:401});
  const snapshot=await getPermissionSnapshot(signed.id);
  const reportKey=snapshot.keys.viewAllReports?.granted?"viewAllReports":"viewDepartmentReports";
  const gate=await access(reportKey);if(gate instanceof Response)return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, reportKey, {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const employeeId = searchParams.get("employeeId");
  const billable = searchParams.get("billable"); // "true" | "false" | null = all
  const report = searchParams.get("type") ?? "hr";

  // Date filter
  const dateFilter =
    from || to
      ? {
          date: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(new Date(to).setHours(23, 59, 59, 999)) } : {}),
          },
        }
      : {};

  // Billable filter
  const billableFilter =
    billable === "true"
      ? { isBillable: true }
      : billable === "false"
        ? { isBillable: false }
        : {};

  // Scope: MANAGER sees only their team
  const teamFilter = {};

  // Employee filter (only applied when user has broad access)
  const empFilter =
    employeeId ? { userId: employeeId } : {};

  if (report === "hr") {
    const where = {
      ...dateFilter,
      ...billableFilter,
      ...teamFilter,
      ...empFilter,
    };

    // Fetch all matching logs with relations
    const logs = await prisma.workLog.findMany({
      where:{AND:[where,workScope(user,snapshot.keys[reportKey])]},
      include: {
        user: { select: { id: true, name: true, nameAr: true, dbRole: true, teamId: true } },
        case: { select: { id: true, caseNumber: true, title: true } },
        workType: { select: { name: true, nameAr: true } },
        client: { select: { name: true } },
      },
      orderBy: { date: "desc" },
    });

    // Aggregate per employee
    const byEmployee: Record<
      string,
      {
        userId: string;
        name: string;
        nameAr: string;
        roleName: string | null;
        totalHours: number;
        billableHours: number;
        nonBillableHours: number;
        cases: Set<string>;
        logs: typeof logs;
      }
    > = {};

    for (const log of logs) {
      const uid = log.userId;
      if (!byEmployee[uid]) {
        byEmployee[uid] = {
          userId: uid,
          name: log.user.name,
          nameAr: log.user.nameAr,
          roleName: log.user.dbRole?.name ?? null,
          totalHours: 0,
          billableHours: 0,
          nonBillableHours: 0,
          cases: new Set(),
          logs: [],
        };
      }
      byEmployee[uid].totalHours += log.hours;
      if (log.isBillable) byEmployee[uid].billableHours += log.hours;
      else byEmployee[uid].nonBillableHours += log.hours;
      if (log.case) byEmployee[uid].cases.add(log.case.caseNumber);
      byEmployee[uid].logs.push(log);
    }

    // Totals
    let totalHours = 0;
    let totalBillable = 0;
    let totalNonBillable = 0;

    const rows = Object.values(byEmployee).map((e) => {
      totalHours += e.totalHours;
      totalBillable += e.billableHours;
      totalNonBillable += e.nonBillableHours;
      return {
        userId: e.userId,
        name: e.name,
        nameAr: e.nameAr,
        roleName: e.roleName,
        totalHours: Math.round(e.totalHours * 100) / 100,
        billableHours: Math.round(e.billableHours * 100) / 100,
        nonBillableHours: Math.round(e.nonBillableHours * 100) / 100,
        billableRatio:
          e.totalHours > 0
            ? Math.round((e.billableHours / e.totalHours) * 1000) / 10
            : 0,
        casesCount: e.cases.size,
        caseNumbers: Array.from(e.cases),
        logs: e.logs.map((l) => ({
          id: l.id,
          date: l.date,
          hours: l.hours,
          isBillable: l.isBillable,
          workType: l.workType.name,
          workTypeAr: l.workType.nameAr,
          client: l.client.name,
          caseNumber: l.case?.caseNumber ?? "",
          caseTitle: l.case?.title ?? "",
          notes: l.notes,
        })),
      };
    });

    rows.sort((a, b) => b.totalHours - a.totalHours);

    return safeJson({
      rows,
      totals: {
        totalHours: Math.round(totalHours * 100) / 100,
        billableHours: Math.round(totalBillable * 100) / 100,
        nonBillableHours: Math.round(totalNonBillable * 100) / 100,
        billableRatio:
          totalHours > 0
            ? Math.round((totalBillable / totalHours) * 1000) / 10
            : 0,
      },
    });
  }

  // Legacy report types kept for other pages
  if (report === "employee") {
    const logs = await prisma.workLog.groupBy({
      by: ["userId"],
      where: dateFilter,
      _sum: { hours: true },
    });
    const users = await prisma.user.findMany({
      where: { id: { in: logs.map((l) => l.userId) } },
    });
    return safeJson({
      rows: logs.map((l) => ({
        userId: l.userId,
        totalHours: l._sum.hours ?? 0,
        user: users.find((u) => u.id === l.userId),
      })),
    });
  }

  if (report === "clientHours") {
    const logs = await prisma.workLog.groupBy({
      by: ["clientId"],
      where: dateFilter,
      _sum: { hours: true },
    });
    const clients = await prisma.client.findMany({
      where: { id: { in: logs.map((l) => l.clientId) } },
    });
    return safeJson({
      rows: logs.map((l) => ({
        clientId: l.clientId,
        totalHours: l._sum.hours ?? 0,
        client: clients.find((c) => c.id === l.clientId),
      })),
    });
  }

  if (report === "overdueTasks") {
    const tasks = await prisma.task.findMany({
      where: { deletedAt:null, status: { not: "COMPLETED" }, dueDate: { lt: new Date() } },
      include: { assignedTo: true },
    });
    return safeJson({ tasks });
  }

  return safeJson({ ok: true });
}

export const GET=withPermissionCache(handleGET);
