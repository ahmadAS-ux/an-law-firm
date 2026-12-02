import {withPermissionCache} from "@/lib/permissions.server";
import { NextResponse } from "next/server";import {getCurrentUser,toClientUser} from "@/lib/auth";
export const dynamic="force-dynamic";
// ?optional=1 (used by the app shell) answers "no session" with 200 {user:null}; the plain call keeps its 401 contract.
async function handleGET(request:Request){const user=await getCurrentUser({allowPasswordChange:true});const optional=new URL(request.url).searchParams.get("optional")==="1";return NextResponse.json(user?{user:await toClientUser(user)}:optional?{user:null}:{error:"errors.sessionExpired"},{status:user||optional?200:401,headers:{"Cache-Control":"no-store"}});}

export const GET=withPermissionCache(handleGET);
