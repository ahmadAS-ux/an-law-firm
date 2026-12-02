import {withPermissionCache} from "@/lib/permissions.server";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";import { prisma } from "@/lib/prisma";import { validPassword,hashPassword,checkPassword } from "@/lib/password";import { AUTH_COOKIE_NAME,signSession,SESSION_SECONDS } from "@/lib/session-token";
export const dynamic="force-dynamic";
async function handlePOST(request:Request){const u=await getCurrentUser({allowPasswordChange:true});if(!u)return NextResponse.json({error:"errors.sessionExpired"},{status:401});const b=await request.json().catch(()=>null);if(!validPassword(b?.password,u.email))return NextResponse.json({error:"auth.weakPassword"},{status:400});const encoded=await hashPassword(b.password);
 const changed=await prisma.$transaction(async tx=>{await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${u.id} FOR UPDATE`;const current=await tx.user.findUniqueOrThrow({where:{id:u.id}});if(!current.isActive||current.deletedAt||current.sessionVersion!==u.sessionVersion||!current.passwordHash||typeof b.currentPassword!=="string"||!await checkPassword(b.currentPassword,current.passwordHash)||await checkPassword(b.password,current.passwordHash))return null;const result=await tx.user.update({where:{id:u.id},data:{passwordHash:encoded,mustChangePassword:false,passwordChangedAt:new Date(),sessionVersion:{increment:1},failedLoginCount:0,lockedUntil:null}});await tx.auditLog.create({data:{userId:u.id,action:"USER_PASSWORD_CHANGED",entityType:"User",entityId:u.id,category:"AUTH"}});return result;},{timeout:15000});
 if(!changed)return NextResponse.json({error:"auth.failed"},{status:401});const r=NextResponse.json({ok:true});r.cookies.set(AUTH_COOKIE_NAME,await signSession(u.id,process.env.NEXTAUTH_SECRET,undefined,changed.sessionVersion),{httpOnly:true,path:"/",sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:SESSION_SECONDS});return r;
}

export const POST=withPermissionCache(handlePOST);
