import {withPermissionCache} from "@/lib/permissions.server";
import {NextResponse} from "next/server";import {getCurrentUser} from "@/lib/auth";import {prisma} from "@/lib/prisma";
export const dynamic="force-dynamic";
async function handlePOST(){const u=await getCurrentUser({allowPasswordChange:true});if(!u)return NextResponse.json({error:"errors.sessionExpired"},{status:401});await prisma.$transaction(async tx=>{await tx.user.update({where:{id:u.id},data:{sessionVersion:{increment:1}}});await tx.auditLog.create({data:{userId:u.id,action:"LOGOUT_ALL",entityType:"User",entityId:u.id,category:"AUTH"}});});return NextResponse.json({ok:true});}

export const POST=withPermissionCache(handlePOST);
