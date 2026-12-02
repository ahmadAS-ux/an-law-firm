import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import {matterScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

async function handleGET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const gate = await access("viewMatterContent"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) return safeJson({ error: "errors.sessionExpired" }, { status: 401 });

  const matter = await prisma.matter.findFirst({
    where: {AND:[{id:params.id},matterScope(user,(await getPermissionSnapshot(user.id)).keys[gate.key])]},
    include: {
      client: true,
      department: true,
      assignedTo: { select: { id: true, name: true, nameAr: true } },
      approvedBy: { select: { id: true, name: true, nameAr: true } },
    },
  });
  if (!matter) return safeJson({ error: "errors.notFound" }, { status: 404 });
  return safeJson({ matter });
}

async function handlePATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  const gate = await access("editApprovedMatter"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) return safeJson({ error: "errors.sessionExpired" }, { status: 401 });

  const matter = await prisma.matter.findFirst({
    where: {AND:[{id:params.id},matterScope(user,(await getPermissionSnapshot(user.id)).keys[gate.key])]},
    include: { department: true },
  });
  if (!matter) return safeJson({ error: "errors.notFound" }, { status: 404 });

  const body = await request.json().catch(() => ({}));

  // Approval action
  if (body.action === "approve") {
    const isPartner = await hasPermissionDb(user.id,"approveMatter",{ownerId:matter.assignedToId,departmentId:matter.departmentId});
    const isOwnDeptManager = false;
    if (!isPartner && !isOwnDeptManager) {
      return safeJson({ error: "errors.forbidden" }, { status: 403 });
    }
    const updated = await prisma.matter.update({
      where: { id: params.id },
      data: {
        status: "ACTIVE",
        approvedById: user.id,
        approvedAt: new Date(),
      },
    });
    await createAuditLog(user.id, "UPDATE", "Matter", matter.id, {
      action: "approve",
      from: "PENDING_APPROVAL",
      to: "ACTIVE",
    });
    return safeJson({ matter: updated });
  }

  // Status/field update — requires editApprovedMatter for ACTIVE matters
  if (
    matter.status !== "PENDING_APPROVAL" &&
    !(await hasPermissionDb(user.id, "editApprovedMatter", {ownerId:user.id,departmentId:user.departmentId}))
  ) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }

  const updated = await prisma.matter.update({
    where: { id: params.id },
    data: {
      ...(body.title !== undefined && { title: String(body.title) }),
      ...(body.titleAr !== undefined && { titleAr: String(body.titleAr) }),
      ...(body.description !== undefined && { description: String(body.description) }),
      ...(body.status !== undefined && { status: body.status }),
    },
  });
  await createAuditLog(user.id, "UPDATE", "Matter", matter.id, { fields: Object.keys(body) });
  return safeJson({ matter: updated });
}

async function handleDELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const gate = await access("deleteMatter"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "deleteMatter", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }

  const matter = await prisma.matter.findFirst({
    where: {AND:[{id:params.id},matterScope(user,(await getPermissionSnapshot(user.id)).keys[gate.key])]},
  });
  if (!matter) return safeJson({ error: "errors.notFound" }, { status: 404 });

  await prisma.matter.update({
    where: { id: params.id },
    data: { deletedAt: new Date() },
  });
  await createAuditLog(user.id, "DELETE", "Matter", params.id, { soft: true });
  return safeJson({ ok: true });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
export const DELETE=withPermissionCache(handleDELETE);
