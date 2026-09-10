import { cookies } from "next/headers";
import type { Prisma } from "@prisma/client";
import type { ClientUserDTO } from "@/types/auth";
import { prisma } from "@/lib/prisma";
import { getPermissionSnapshot } from "./permissions.server";
import { AUTH_COOKIE_NAME, verifySessionClaims } from "./session-token";
export { AUTH_COOKIE_NAME } from "./session-token";
export const sessionSelect = { id:true, name:true, nameAr:true, email:true, roleId:true, dbRole:true, departmentId:true, teamId:true, avatarUrl:true, isActive:true, deletedAt:true, mustChangePassword:true, sessionVersion:true } satisfies Prisma.UserSelect;
export type SessionUser = Prisma.UserGetPayload<{select: typeof sessionSelect}>;
export async function getSessionUserId() { const jar=await cookies(); return (await verifySessionClaims(jar.get(AUTH_COOKIE_NAME)?.value, process.env.NEXTAUTH_SECRET))?.uid ?? null; }
export async function getCurrentUser(options: { allowPasswordChange?: boolean } = {}): Promise<SessionUser|null> {
 const jar=await cookies(); const claims=await verifySessionClaims(jar.get(AUTH_COOKIE_NAME)?.value,process.env.NEXTAUTH_SECRET); if(!claims)return null;
 const u=await prisma.user.findUnique({where:{id:claims.uid},select:sessionSelect});
 if(!u?.isActive || u.deletedAt || u.sessionVersion!==claims.sessionVersion || (!options.allowPasswordChange && u.mustChangePassword))return null;
 return u;
}
export async function toClientUser(user:SessionUser):Promise<ClientUserDTO>{ return {id:user.id,name:user.name,nameAr:user.nameAr,email:user.email,roleName:user.dbRole?.name??null,departmentId:user.departmentId,teamId:user.teamId,avatarUrl:user.avatarUrl,mustChangePassword:user.mustChangePassword,permissions:await getPermissionSnapshot(user.id)}; }
