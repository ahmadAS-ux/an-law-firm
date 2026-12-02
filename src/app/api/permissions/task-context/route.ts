import {withPermissionCache} from "@/lib/permissions.server";
import {NextResponse} from "next/server";import {access} from "@/lib/api-access";import {prisma} from "@/lib/prisma";
export const dynamic="force-dynamic";
async function handleGET(){const a=await access("viewTasks");if(a instanceof Response)return a;return NextResponse.json({enabled:(await prisma.systemFlag.findUnique({where:{key:"SYSTEM_ADMIN_TASK_CONTEXT"}}))?.value==="on"});}
async function handlePATCH(r:Request){const a=await access("editPermissions");if(a instanceof Response)return a;if(a.snapshot.roleName!=="PARTNER")return NextResponse.json({error:"errors.forbidden"},{status:403});const b=await r.json().catch(()=>null);if(typeof b?.enabled!=="boolean")return NextResponse.json({error:"errors.invalid"},{status:400});await prisma.$transaction(async tx=>{const before=await tx.systemFlag.findUnique({where:{key:"SYSTEM_ADMIN_TASK_CONTEXT"}});await tx.systemFlag.upsert({where:{key:"SYSTEM_ADMIN_TASK_CONTEXT"},create:{key:"SYSTEM_ADMIN_TASK_CONTEXT",value:b.enabled?"on":"off"},update:{value:b.enabled?"on":"off"}});await tx.auditLog.create({data:{userId:a.user.id,action:"TASK_CONTEXT_FLAG_CHANGED",entityType:"SystemFlag",entityId:"SYSTEM_ADMIN_TASK_CONTEXT",details:JSON.stringify({before:before?.value??"off",after:b.enabled?"on":"off"}),category:"PERMISSION"}});});return NextResponse.json({ok:true});}

export const GET=withPermissionCache(handleGET);
export const PATCH=withPermissionCache(handlePATCH);
