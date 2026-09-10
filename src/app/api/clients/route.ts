import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import {clientScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { Prisma } from "@prisma/client";

async function handleGET(request: Request) {
  const gate = await access("viewClients"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "Unauthorized" }, { status: 401 });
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
    return safeJson({ error: "Forbidden" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({}));

  const name = String(body.name ?? "").trim();
  if (!name) {
    return safeJson({ error: "Name required" }, { status: 400 });
  }

  const dup = await prisma.client.findFirst({
    where: {
      OR: [
        { name: { equals: name } },
        { nameAr: { equals: String(body.nameAr ?? "").trim() } },
      ],
    },
  });
  if (dup) {
    return safeJson(
      { error: "Possible duplicate client", code: "CONFLICT" },
      { status: 409 },
    );
  }

  const client = await prisma.client.create({
    data: {
      name,
      nameAr: String(body.nameAr ?? name).trim(),
      email: String(body.email ?? ""),
      phone: String(body.phone ?? ""),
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
