// v0.10.0 local QA fixture: one clearly-labelled test login per role plus realistic volume.
// Disposable local PostgreSQL only (127.0.0.1:55437). Never run against staging or shared databases.
// QA_PASSWORD must be supplied through the process environment; it is never printed.
import {PrismaClient} from '@prisma/client';
import {seedReference} from '../prisma/seed/reference';
import {seedDemo} from '../prisma/seed/demo';
import {hashPassword} from '../src/lib/password';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid');
if (url.hostname !== '127.0.0.1' || url.port !== '55437') throw new Error('Disposable local database required (127.0.0.1:55437)');
const password = process.env.QA_PASSWORD;
if (!password || password.length < 12) throw new Error('QA_PASSWORD (12+ characters) must be set in the process environment');

const db = new PrismaClient({datasourceUrl: process.env.DATABASE_URL});
const ROLE_LABELS: Record<string, [string, string]> = {
  PARTNER: ['QA Partner', 'مختبر الشريك'],
  ADMIN_STAFF: ['QA Admin Staff', 'مختبر الموظف الإداري'],
  SYSTEM_ADMIN: ['QA System Admin', 'مختبر مدير النظام'],
  DEPARTMENT_MANAGER: ['QA Department Manager', 'مختبر مدير القسم'],
  EMPLOYEE: ['QA Employee', 'عبدالرحمن بن عبدالعزيز بن محمد الفلاني (مختبر الموظف)'],
  ACCOUNTANT: ['QA Accountant', 'مختبر المحاسب'],
};

async function main() {
  process.env.ALLOW_DEMO_SEED = 'true';
  await seedReference(db);
  await db.systemFlag.upsert({where: {key: 'DEMO_DATABASE'}, create: {key: 'DEMO_DATABASE'}, update: {}});
  const demo = await seedDemo(db);
  const department = await db.department.findUniqueOrThrow({where: {name: 'Litigation'}});
  const roles = await db.role.findMany();
  const passwordHash = await hashPassword(password!);
  const users: Record<string, {id: string}> = {};
  for (const [roleName, [name, nameAr]] of Object.entries(ROLE_LABELS)) {
    const roleId = roles.find(r => r.name === roleName)!.id;
    const email = `qa-${roleName.toLowerCase().replace(/_/g, '-')}@test.anlawfirm.local`;
    users[roleName] = await db.user.create({data: {email, name, nameAr, role: 'DEPRECATED', roleId, departmentId: department.id, isDemo: true, passwordHash, mustChangePassword: false}});
  }
  await db.user.create({data: {email: 'qa-first-login@test.anlawfirm.local', name: 'QA First Login', nameAr: 'مختبر الدخول الأول', role: 'DEPRECATED', roleId: roles.find(r => r.name === 'EMPLOYEE')!.id, departmentId: department.id, isDemo: true, passwordHash, mustChangePassword: true}});
  const client = await db.client.create({data: {name: 'Al-Fulani Trading & Contracting Holding Company', nameAr: 'شركة الفلاني القابضة للتجارة والمقاولات والاستثمار العقاري المحدودة', createdById: users.PARTNER.id, isDemo: true}});
  const legalCase = await db.case.create({data: {caseNumber: `QA-${Date.now()}`, title: 'Commercial dispute — QA', titleAr: 'نزاع تجاري — اختبار', status: 'OPEN', priority: 'HIGH', openDate: new Date(), clientId: client.id, assignedToId: users.EMPLOYEE.id, createdById: users.PARTNER.id, departmentId: department.id, isDemo: true}});
  const statuses = ['PENDING_APPROVAL', 'TODO', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'];
  const assignees = [users.EMPLOYEE.id, users.DEPARTMENT_MANAGER.id, users.ACCOUNTANT.id, users.ADMIN_STAFF.id];
  const base = Date.UTC(2026, 10, 1, 6, 0, 0);
  await db.task.createMany({data: Array.from({length: 200}, (_, i) => ({
    title: `Volume task ${i + 1}`, titleAr: `مهمة حجم ${i + 1}`, description: `Volume fixture ${i + 1}`, descriptionAr: `بيانات اختبار الحجم ${i + 1}`,
    status: statuses[i % statuses.length], priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'][i % 4], dueDate: new Date(base + i * 6 * 3600000),
    caseId: i % 2 ? legalCase.id : null, assignedToId: assignees[i % assignees.length], createdById: users.EMPLOYEE.id,
    approvedById: statuses[i % statuses.length] === 'PENDING_APPROVAL' || statuses[i % statuses.length] === 'REJECTED' ? null : users.PARTNER.id,
    rejectedById: statuses[i % statuses.length] === 'REJECTED' ? users.ADMIN_STAFF.id : null,
    rejectionNote: statuses[i % statuses.length] === 'REJECTED' ? 'Volume fixture rejection' : null, isDemo: true,
  }))});
  console.log(JSON.stringify({qaUsers: Object.keys(users).length + 1, demoUsers: demo.users.length, volumeTasks: 200, client: client.id, case: legalCase.id}));
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'QA fixture failure'); process.exitCode = 1; }).finally(() => db.$disconnect());
