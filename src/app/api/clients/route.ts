import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import {clientScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { Prisma } from "@prisma/client";
import { duplicateWhere, validateClientInput } from "@/lib/client-input";

async function handleGET(request: Request) {
  const gate = await access("viewClients"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") ?? "";
  const status = searchParams.get("status");

  const baseWhere: Prisma.ClientWhereInput = {};
  if (status === "active") baseWhere.isActive = true;
  if (status === "inactive") baseWhere.isActive = false;

  if (search) {
    baseWhere.OR = [
      { name: { contains: search } },
      { nameAr: { contains: search } },
      { email: { contains: search } },
    ];
  }

  const clients = await prisma.client.findMany({
    where: {AND:[baseWhere,clientScope(user,(await getPermissionSnapshot(user.id)).keys.viewClients)]},
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { cases: true } },
    },
  });

  return safeJson({ clients });
}

async function handlePOST(request: Request) {
  const gate = await access("manageClients"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "manageClients", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));

  // AN-01/AN-05: either name is enough; email and phone are checked when given.
  const check = validateClientInput(body);
  if (!check.ok) {
    return safeJson({ error: check.code, code: check.code }, { status: 400 });
  }
  const { name, nameAr, email, phone } = check.data;

  // Checked firm-wide but answered without any detail of the other record, so it reveals nothing
  // outside the caller's scope (AN-13). Empty names are never compared (duplicate-check bug).
  const dupWhere = duplicateWhere({ name, nameAr });
  const dup = dupWhere ? await prisma.client.findFirst({ where: dupWhere, select: { id: true } }) : null;
  if (dup) {
    return safeJson(
      { error: "clients.duplicate", code: "clients.duplicate" },
      { status: 409 },
    );
  }

  const client = await prisma.client.create({
    data: {
      name,
      nameAr,
      email,
      phone,
      address: String(body.address ?? ""),
      addressAr: String(body.addressAr ?? ""),
      notes: String(body.notes ?? ""),
      notesAr: String(body.notesAr ?? ""),
      isActive: body.isActive !== false,
      createdById: user.id,
    },
  });

  await createAuditLog(user.id, "CREATE", "Client", client.id, {
    name: client.name,
  });

  return safeJson({ client });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
