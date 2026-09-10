import "server-only";
import { prisma } from "./prisma";
import { checkPassword, hashPassword } from "./password";
const dummy = hashPassword("non-account-timing-placeholder");
export async function authenticate(email: string, password: string) {
  const matches = await prisma.user.findMany({ where: { email: { equals: email.trim(), mode: "insensitive" } }, select: { id: true }, take: 2 });
  if (matches.length !== 1) {
    await checkPassword(password, await dummy);
    await prisma.authenticationEvent.create({ data: { action: "LOGIN_FAILED" } });
    return null;
  }
  return prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${matches[0].id} FOR UPDATE`;
    const u = await tx.user.findUniqueOrThrow({ where: { id: matches[0].id }, include: { dbRole: true } });
    const correct = await checkPassword(password, u.passwordHash ?? await dummy);
    const locked = !!u.lockedUntil && u.lockedUntil > new Date();
    if (!u.isActive || u.deletedAt || !u.passwordHash || locked || !correct) {
      const failures = u.lockedUntil && !locked ? 1 : u.failedLoginCount + 1;
      if (u.isActive && !u.deletedAt && !locked) await tx.user.update({ where: { id: u.id }, data: { failedLoginCount: failures, lockedUntil: failures >= 5 ? new Date(Date.now() + 15 * 60000) : null } });
      await tx.auditLog.create({ data: { userId: u.id, action: locked || failures >= 5 ? "LOGIN_LOCKED" : "LOGIN_FAILED", entityType: "User", entityId: u.id, category: "AUTH" } });
      return null;
    }
    await tx.user.update({ where: { id: u.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
    await tx.auditLog.create({ data: { userId: u.id, action: "LOGIN_SUCCESS", entityType: "User", entityId: u.id, category: "AUTH" } });
    return u;
  }, { timeout: 15000 });
}
