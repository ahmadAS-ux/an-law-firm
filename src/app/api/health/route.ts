import {withPermissionCache} from "@/lib/permissions.server";
import {NextResponse} from "next/server";import {access} from "@/lib/api-access";
export const dynamic="force-dynamic";
async function handleGET(){const a=await access("viewDashboard");if(a instanceof Response)return a;return NextResponse.json({status:"ok",timestamp:Date.now()});}

export const GET=withPermissionCache(handleGET);
