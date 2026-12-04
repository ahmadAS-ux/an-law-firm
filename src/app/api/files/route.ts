import {withPermissionCache} from "@/lib/permissions.server";

import { writeFile } from "fs/promises";

import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {requirePermission} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import {Prisma} from "@prisma/client";
import {caseScope} from "@/lib/scope";
import { createAuditLog } from "@/lib/audit";

import { canReadFile } from "@/lib/file-access";
import { newStorageKey, resolveStorageKey, prepareStorageParent, uploadStorageDurable } from "@/lib/file-storage";
import { documentsEnabled } from "@/lib/documents";
import { identitySelect } from "@/lib/api-access";
export const dynamic = "force-dynamic";
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
]);

async function handleGET(request: Request) {
 const gate=await access("viewFiles");if(gate instanceof Response)return gate;
  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const caseId = searchParams.get("caseId");

  const where: Prisma.FileWhereInput = {deletedAt:null,OR:[{case:{AND:[caseScope(user,gate.snapshot.keys.viewCases),caseScope(user,gate.snapshot.keys.viewFiles)]}},...(gate.snapshot.keys.viewFiles.scope==="ALL"?[{caseId:null}]:[])]};
  if (caseId) where.caseId = caseId;


  const files = await prisma.file.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { case: { select: { id: true, caseNumber: true, title: true, titleAr: true, assignedToId: true, createdById: true, departmentId: true, client: { select: { id: true, name: true, nameAr: true } } } }, uploadedBy: { select: identitySelect } },
  });
  // Client data boundary: uploads stay off unless DOCUMENTS_ENABLED=true (src/lib/documents.ts).
  return safeJson({ uploadsEnabled: documentsEnabled() && uploadStorageDurable(), uploadsNotice: documentsEnabled() ? "files.storageNotDurable" : "files.disabled", files: (await Promise.all(files.map(async file=>await canReadFile(user,file)?file:null))).filter((file):file is NonNullable<typeof file>=>file!==null).map(({ storageKey: _key, url: _url, ...file }) => { void _key; void _url; return file; }) });
}

async function handlePOST(request: Request) {
 const gate=await access("uploadFiles");if(gate instanceof Response)return gate;
  const user = await getCurrentUser();
  if (!user) {
    return safeJson({ error: "errors.sessionExpired" }, { status: 401 });
  }
  if (!documentsEnabled()) return safeJson({ error: "files.disabled" }, { status: 403 });
  if (!uploadStorageDurable()) return safeJson({ error: "files.storageNotDurable" }, { status: 503 });
  const form = await request.formData();
  const file = form.get("file");
  const caseId = String(form.get("caseId") ?? "");
  if (!(file instanceof Blob) || !caseId) {
    return safeJson({ error: "files.error.required" }, { status: 400 });
  }

  const mimeType = (file as File).type || "application/octet-stream";
  if (!ALLOWED.has(mimeType)) {
    return safeJson({ error: "files.error.type" }, { status: 400 });
  }
  if ((file as File).size > MAX_BYTES) {
    return safeJson({ error: "files.error.size" }, { status: 400 });
  }

  const c = await prisma.case.findUnique({ where: { id: caseId } });
  if (!c) {
    return safeJson({ error: "files.error.case" }, { status: 404 });
  }
  const mayUpload = !await requirePermission(user,"uploadFiles",{ownerIds:[c.assignedToId,c.createdById],departmentId:c.departmentId});
  if (!mayUpload) {
    return safeJson({ error: "files.error.forbidden" }, { status: 403 });
  }

  const originalName = (file as File).name || "upload";
  const safeBase = originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const existing = await prisma.file.findMany({
    where: { caseId, name: safeBase },
    orderBy: { version: "desc" },
    take: 1,
  });
  const version = existing[0] ? existing[0].version + 1 : 1;

  const ext: Record<string, string> = { "application/pdf": "pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx", "image/jpeg": "jpg", "image/png": "png" };
  const storageKey = newStorageKey(ext[mimeType]);
  const fsPath = resolveStorageKey(storageKey);
  await prepareStorageParent(storageKey);
  const buf = Buffer.from(await file.arrayBuffer());


  await writeFile(fsPath, buf, { flag: "wx" });


  const rec = await prisma.file.create({
    data: {
      name: safeBase,
      originalName,
      mimeType,
      size: buf.length,
      storageKey,
      caseId,
      uploadedById: user.id,
      version,
    },
  });

  await createAuditLog(user.id, "CREATE", "File", rec.id, { name: safeBase });
  const { storageKey: _key, url: _url, ...fileDTO } = rec; void _key; void _url;
  return safeJson({ file: fileDTO });
}

export const GET=withPermissionCache(handleGET);
export const POST=withPermissionCache(handlePOST);
