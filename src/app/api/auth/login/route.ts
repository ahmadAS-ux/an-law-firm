import {withPermissionCache} from "@/lib/permissions.server";
import { NextResponse } from "next/server";
import { authenticate } from "@/lib/login.server";
import { toClientUser } from "@/lib/auth";
import { AUTH_COOKIE_NAME, signSession, validSecret, SESSION_SECONDS } from "@/lib/session-token";
export const dynamic="force-dynamic";
async function handlePOST(request:Request){
 if(!validSecret(process.env.NEXTAUTH_SECRET))return NextResponse.json({error:"auth.unavailable"},{status:503});
 const body=await request.json().catch(()=>null);
 if(!body || typeof body.email!=="string" || typeof body.password!=="string" || body.email.length>254 || body.password.length>256)return NextResponse.json({error:"auth.failed"},{status:401});
 const user=await authenticate(body.email,body.password);
 if(!user)return NextResponse.json({error:"auth.failed"},{status:401});
 const response=NextResponse.json({user:await toClientUser(user)},{headers:{"Cache-Control":"no-store"}});
 response.cookies.set(AUTH_COOKIE_NAME,await signSession(user.id,process.env.NEXTAUTH_SECRET,undefined,user.sessionVersion),{httpOnly:true,path:"/",sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:SESSION_SECONDS});return response;
}
async function handleDELETE(){const r=NextResponse.json({ok:true});r.cookies.set(AUTH_COOKIE_NAME,"",{httpOnly:true,path:"/",sameSite:"lax",secure:process.env.NODE_ENV==="production",maxAge:0});return r;}

export const POST=withPermissionCache(handlePOST);
export const DELETE=withPermissionCache(handleDELETE);
