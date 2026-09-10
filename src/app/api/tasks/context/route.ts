import {withPermissionCache} from "@/lib/permissions.server";
import {NextResponse} from "next/server";import {access} from "@/lib/api-access";import {prisma} from "@/lib/prisma";import {caseScope} from "@/lib/scope";
export const dynamic="force-dynamic";
async function handleGET(){const a=await access("createTasks");if(a instanceof Response)return a;const technical=a.snapshot.roleName==="SYSTEM_ADMIN";const enabled=(await prisma.systemFlag.findUnique({where:{key:"SYSTEM_ADMIN_TASK_CONTEXT"}}))?.value==="on";if(technical&&!enabled)return NextResponse.json({cases:[]});const cases=await prisma.case.findMany({where:technical?{deletedAt:null}:caseScope(a.user,a.snapshot.keys.viewCases),select:{id:true,caseNumber:true,title:true,titleAr:true,client:{select:{id:true,name:true,nameAr:true}}},take:500});return NextResponse.json({cases});}

export const GET=withPermissionCache(handleGET);
