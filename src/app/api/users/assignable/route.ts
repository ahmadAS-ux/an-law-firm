import {withPermissionCache} from "@/lib/permissions.server";
import {NextResponse} from "next/server";import {access,identitySelect} from "@/lib/api-access";import {prisma} from "@/lib/prisma";
export const dynamic="force-dynamic";
async function handleGET(){const a=await access("viewAssignableUsers");if(a instanceof Response)return a;const scope=a.snapshot.keys.viewAssignableUsers.scope;const users=await prisma.user.findMany({where:{isActive:true,deletedAt:null,...(scope==="OWN"?{id:a.user.id}:scope==="OWN_DEPARTMENT"?{departmentId:a.user.departmentId??"__none__"}:{})},select:identitySelect,orderBy:{name:"asc"}});return NextResponse.json({users});}

export const GET=withPermissionCache(handleGET);
