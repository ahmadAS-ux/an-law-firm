import {withPermissionCache} from "@/lib/permissions.server";
import { NextResponse } from "next/server";import {getCurrentUser,toClientUser} from "@/lib/auth";
export const dynamic="force-dynamic";
async function handleGET(){const user=await getCurrentUser({allowPasswordChange:true});return NextResponse.json(user?{user:await toClientUser(user)}:{error:"Unauthorized"},{status:user?200:401,headers:{"Cache-Control":"no-store"}});}

export const GET=withPermissionCache(handleGET);
