import {withPermissionCache} from "@/lib/permissions.server";
// Retained as a denial stub under the no-file-deletion instruction. No user-list query enters the production route.
import { NextResponse } from "next/server";
export const dynamic="force-dynamic";
async function handleGET(){return NextResponse.json({error:"errors.notFound"},{status:404});}

export const GET=withPermissionCache(handleGET);
