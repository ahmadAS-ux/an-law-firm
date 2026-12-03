import { withPermissionCache } from "@/lib/permissions.server";
import { access, safeJson } from "@/lib/api-access";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { currentPermissionVersion } from "@/lib/permission-versions";

export const dynamic = "force-dynamic";

// v0.11.0 (permissions design §13.1 #1, #5): the numbered history of permission changes, read-only.
// ?number=N returns that version's full snapshot so a past state can be viewed; there is no write route.
async function handleGET(request: NextRequest) {
  const gate = await access("viewPermissions"); if (gate instanceof Response) return gate;
  await currentPermissionVersion();
  const n = Number(request.nextUrl.searchParams.get("number"));
  if (Number.isInteger(n) && n > 0) {
    const version = await prisma.permissionVersion.findUnique({ where: { number: n }, include: { actor: { select: { id: true, name: true, nameAr: true } } } });
    if (!version) return safeJson({ error: "errors.notFound" }, { status: 404 });
    return safeJson({ version });
  }
  const versions = await prisma.permissionVersion.findMany({
    orderBy: { number: "desc" },
    take: 100,
    select: { number: true, kind: true, reason: true, changes: true, createdAt: true, actor: { select: { id: true, name: true, nameAr: true } } },
  });
  return safeJson({ versions });
}

export const GET = withPermissionCache(handleGET);
