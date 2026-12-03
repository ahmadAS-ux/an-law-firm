import { withPermissionCache } from "@/lib/permissions.server";
import { access, safeJson, visibleCase } from "@/lib/api-access";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { taskScope } from "@/lib/scope";
import { stampsFor } from "@/lib/permission-versions";

export const dynamic = "force-dynamic";

// v0.11.0 (permissions design §13.1 #3): the recorded actions of one case or task, for a readable line on its
// page. Only someone who can see the record gets its stamps.
async function handleGET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get("entityType");
  const id = request.nextUrl.searchParams.get("entityId") ?? "";
  if (!id || (type !== "Case" && type !== "Task")) return safeJson({ error: "errors.invalid" }, { status: 400 });
  const gate = await access(type === "Case" ? "viewCases" : "viewTasks"); if (gate instanceof Response) return gate;
  const visible = type === "Case"
    ? await visibleCase(gate.user, id)
    : await prisma.task.findFirst({ where: { AND: [{ id, deletedAt: null }, taskScope(gate.user, gate.snapshot.keys.viewTasks)] }, select: { id: true } });
  if (!visible) return safeJson({ error: "errors.notFound" }, { status: 404 });
  return safeJson({ stamps: await stampsFor(type, [id]) });
}

export const GET = withPermissionCache(handleGET);
