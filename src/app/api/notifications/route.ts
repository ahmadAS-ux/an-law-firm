import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

async function handleGET(request: Request) {
  const gate = await access("viewNotifications"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const limit = Math.min(
    Number(searchParams.get("limit") ?? "50"),
    100,
  );
  const unreadOnly = searchParams.get("unread") === "1";

  const deletedLinks=(await prisma.task.findMany({where:{deletedAt:{not:null}},select:{id:true}})).map(t=>'/tasks/'+t.id);
  const visibleNotification={OR:[{link:null},{link:{notIn:deletedLinks}}]};
  const where = {...visibleNotification,
    userId: user.id,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    prisma.notification.count({ where: { ...visibleNotification, userId: user.id, isRead: false } }),
  ]);

  return safeJson({ items, unreadCount });
}

async function handlePATCH(request: Request) {
  const gate = await access("viewNotifications"); if (gate instanceof Response) return gate;

  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const ids = body.ids as string[] | undefined;
  const markAll = body.markAll === true;

  if (markAll) {
    await prisma.notification.updateMany({
      where: { userId: user.id },
      data: { isRead: true },
    });
    return safeJson({ ok: true });
  }
  if (ids?.length) {
    await prisma.notification.updateMany({
      where: { userId: user.id, id: { in: ids } },
      data: { isRead: true },
    });
  }
  return safeJson({ ok: true });
}

export const dynamic="force-dynamic";

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
