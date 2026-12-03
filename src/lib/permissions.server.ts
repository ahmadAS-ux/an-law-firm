import "server-only";
import {AsyncLocalStorage} from "node:async_hooks";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { en } from "@/i18n/en";
import { ar } from "@/i18n/ar";
import { permits, type Actor, type Context, type Snapshot } from "./scope";
export type PermissionContext = Context;
async function loadSnapshot(userId:string):Promise<Snapshot> {
 const user=await prisma.user.findUnique({where:{id:userId},select:{isActive:true,deletedAt:true,dbRole:{include:{permissions:{include:{permission:true}}}}}});
 if(!user?.isActive || user.deletedAt || !user.dbRole)return {roleName:"",keys:{}};
 return {roleName:user.dbRole.name,keys:Object.fromEntries(user.dbRole.permissions.map(rp=>[rp.permission.key,{granted:rp.granted,scope:rp.scope}]))};
}
const requestSnapshots=new AsyncLocalStorage<Map<string,Promise<Snapshot>>>();
export function withPermissionCache<A extends unknown[],R>(fn:(...args:A)=>R){return (...args:A)=>requestSnapshots.run(new Map(),()=>fn(...args));}
export function getPermissionSnapshot(userId:string){const cache=requestSnapshots.getStore();if(!cache)return loadSnapshot(userId);let pending=cache.get(userId);if(!pending){pending=loadSnapshot(userId);cache.set(userId,pending);}return pending;}
export async function hasPermissionDb(userId:string,key:string,ctx?:Context){const u=await prisma.user.findUnique({where:{id:userId},select:{id:true,departmentId:true}});return !!u&&permits(u,(await getPermissionSnapshot(userId)).keys[key],ctx);}
export async function requirePermission(user:Actor,key:string,ctx?:Context){ return permits(user,(await getPermissionSnapshot(user.id)).keys[key],ctx)?null:forbiddenFor(key); }
// AN-16: a refusal names the missing permission in both languages, so the page can say which one to ask for.
// v0.11.0: labels come from the registry translations (permOpt.<key>); the database description is the fallback.
async function forbiddenFor(key:string){const l=en["permOpt."+key],la=ar["permOpt."+key];const p=l&&la?{description:l,descriptionAr:la}:await prisma.permission.findUnique({where:{key},select:{description:true,descriptionAr:true}}).catch(()=>null);return NextResponse.json({error:"errors.forbidden",...(p?{permission:{key,label:p.description,labelAr:p.descriptionAr}}:{})},{status:403});}
export async function getPermissionId(key:string){return (await prisma.permission.findUnique({where:{key},select:{id:true}}))?.id??"";}
export async function getRolePermissions(roleId:string){return prisma.rolePermission.findMany({where:{roleId},include:{permission:true}});}
export async function buildPermissionSnapshot(userId:string){const s=await getPermissionSnapshot(userId); const entries=Object.entries(s.keys).filter(([,g])=>g.granted && ["ALL","OWN","OWN_DEPARTMENT"].includes(g.scope));return {granted:new Set(entries.map(([k])=>k)),scopes:new Map(entries.map(([k,g])=>[k,g.scope]))};}
