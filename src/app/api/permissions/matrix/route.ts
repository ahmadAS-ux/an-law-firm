import {withPermissionCache} from "@/lib/permissions.server";
import {access,safeJson} from "@/lib/api-access";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/api-permissions";
import { hasPermissionDb } from "@/lib/permissions.server";


export const dynamic = "force-dynamic";

async function handleGET() {
  const gate = await access("viewPermissions"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;

  const [roles, permissions, rolePermissions] = await Promise.all([
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.permission.findMany({ orderBy: [{ category: "asc" }, { key: "asc" }] }),
    prisma.rolePermission.findMany(),
  ]);

  return safeJson({ roles, permissions, rolePermissions });
}

async function handlePATCH(request: NextRequest) {
  const gate = await access("editPermissions"); if (gate instanceof Response) return gate;

  const userOrErr = await requireUser();
  if (userOrErr instanceof Response) return userOrErr;
  const user = userOrErr;

  const canEdit = await hasPermissionDb(user.id, "editPermissions");
  if (!canEdit) {
    return safeJson({ error: "errors.forbidden" }, { status: 403 });
  }

  const body:unknown=await request.json().catch(()=>null);
  if(!Array.isArray(body)||body.length>500||body.some(u=>!u||typeof u.roleId!=="string"||typeof u.permissionId!=="string"||typeof u.granted!=="boolean"||!["ALL","OWN","OWN_DEPARTMENT"].includes(u.scope)))return safeJson({error:"perm.invalidUpdate"},{status:400});
  const changes=body as Array<{roleId:string;permissionId:string;granted:boolean;scope:string}>;
  const outcome=await prisma.$transaction(async tx=>{
    const before=await tx.rolePermission.findMany({where:{OR:changes.map(u=>({roleId:u.roleId,permissionId:u.permissionId}))}});
    if(changes.some(u=>!before.some(r=>r.roleId===u.roleId&&r.permissionId===u.permissionId)))return 400;
    if(before.some(r=>r.isLocked)){await tx.auditLog.create({data:{userId:user.id,action:"PERMISSION_LOCK_VIOLATION",entityType:"RolePermission",entityId:"matrix",category:"PERMISSION",details:JSON.stringify({changes})}});return 409;}
    for(const u of changes){const result=await tx.rolePermission.updateMany({where:{roleId:u.roleId,permissionId:u.permissionId,isLocked:false},data:{granted:u.granted,scope:u.scope}});if(result.count!==1)throw new Error("Policy changed concurrently");}
    await tx.auditLog.create({data:{userId:user.id,action:"UPDATE",entityType:"RolePermission",entityId:"matrix",category:"PERMISSION",details:JSON.stringify({before,after:changes})}});return 200;
  },{isolationLevel:"Serializable"});
  return safeJson(outcome===200?{ok:true}:{error:"perm.updateRejected"},{status:outcome});
}

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
