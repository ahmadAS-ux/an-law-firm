import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import {clientScope} from "@/lib/scope";
import {getPermissionSnapshot} from "@/lib/permissions.server";
import { hasPermissionDb } from "@/lib/permissions.server";
import { validateClientInput } from "@/lib/client-input";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };

async function handleGET(_request: Request, ctx: Ctx) {
  const gate = await access("viewClients"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { id } = await ctx.params;
  const client = await prisma.client.findUnique({
    where: { id, AND: clientScope(user, (await getPermissionSnapshot(user.id)).keys[gate.key]) },
    include: {
      cases: { include: { assignedTo: true } },
      workLogs: {
        take: 50,
        orderBy: { date: "desc" },
        include: { workType: true, case: true, user: true },
      },
    },
  });
  if (!client) {
    return safeJson({ error: "errors.notFound" }, { status: 404 });
  }
  if (!(await hasPermissionDb(user.id, "viewClients", {ownerId:user.id,departmentId:user.departmentId}))) {
    const allowed = client.cases.some((c) => c.assignedToId === user.id);
    if (!allowed) {
      return safeJson({ error: "errors.forbidden" }, { status: 403 });
    }
  }

  const files = await prisma.file.findMany({
    where: { case: { clientId: id } },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { uploadedBy: true, case: true },
  });

  return safeJson({ client, files });
}

async function handlePUT(request: Request, ctx: Ctx) {
  const gate = await access("manageClients"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user || !(await hasPermissionDb(user.id, "manageClients", {ownerId:user.id,departmentId:user.departmentId}))) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const body = await request.json().catch(() => ({}));

  const prev = await prisma.client.findUnique({ where: {id,AND:clientScope(user,gate.snapshot.keys[gate.key],"manage")} });
  if (!prev) {
    return safeJson({ error: "errors.notFound" }, { status: 404 });
  }
  // Validate the record as it will be after the edit (AN-05): at least one name, well-formed email and phone.
  const merged = { name: body.name ?? prev.name, nameAr: body.nameAr ?? prev.nameAr, email: body.email ?? prev.email, phone: body.phone ?? prev.phone };
  const check = validateClientInput(merged);
  if (!check.ok) return safeJson({ error: check.code, code: check.code }, { status: 400 });

  const client = await prisma.client.update({
    where: {id,AND:clientScope(user,gate.snapshot.keys[gate.key],"manage")},
    data: {
      name: check.data.name,
      nameAr: check.data.nameAr,
      email: check.data.email,
      phone: check.data.phone,
      address: body.address ?? prev.address,
      addressAr: body.addressAr ?? prev.addressAr,
      notes: body.notes ?? prev.notes,
      notesAr: body.notesAr ?? prev.notesAr,
      isActive: body.isActive ?? prev.isActive,
    },
  });

  await createAuditLog(user.id, "UPDATE", "Client", client.id, {
    before: prev,
    after: client,
  });

  return safeJson({ client });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const PUT=withPermissionCache(handlePUT);
