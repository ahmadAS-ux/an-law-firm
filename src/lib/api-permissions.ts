import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import { requirePermission } from "./permissions.server";
export async function requireUser(){const u=await getCurrentUser();return u?.isActive?u:NextResponse.json({error:"errors.sessionExpired"},{status:401});}
export async function checkApiPermission(_request:NextRequest,key:string){const user=await requireUser();if(user instanceof Response)return user;return await requirePermission(user,key)??user;}
