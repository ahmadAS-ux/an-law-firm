// v0.11.0 HTTP harness (permissions stage A1): numbered versions, stale and lockout refusals, split keys, approver by
// permission, no self-approval, stamps, firm options, permission-only access. Disposable local database only.
import assert from 'node:assert/strict';
import {spawn, type ChildProcess} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import {seedReference} from '../prisma/seed/reference';
import {seedDemo} from '../prisma/seed/demo';
import {signSession} from '../src/lib/session-token';

const url = new URL(process.env.DATABASE_URL ?? '');
if (url.hostname !== '127.0.0.1' || url.port !== '55437') throw new Error('Disposable local database required');
const db = new PrismaClient({datasourceUrl: process.env.DATABASE_URL});
const secret = 'local-v0110-permissions-signing-secret';
const origin = 'http://127.0.0.1:3332';
const basic = 'Basic ' + Buffer.from('test:test').toString('base64');
let server: ChildProcess | undefined;
let checks = 0;
const pass = (s: string) => console.log(`PASS ${++checks}: ${s}`);
const cookies: Record<string, string> = {};
const req = (path: string, role = 'PARTNER', method = 'GET', body?: unknown) => fetch(origin + '/api' + path, {method, headers: {Authorization: basic, Cookie: cookies[role] ?? '', ...(body ? {'Content-Type': 'application/json'} : {})}, body: body ? JSON.stringify(body) : undefined, redirect: 'manual'});
async function good(path: string, role = 'PARTNER', method = 'GET', body?: unknown, status = 200) { const r = await req(path, role, method, body); const b = await r.json(); assert.equal(r.status, status, `${method} ${path} as ${role}: ${JSON.stringify(b)}`); return b; }
async function refused(path: string, role: string, method: string, body: unknown, status: number, error: string) { const r = await req(path, role, method, body); const b = await r.json(); assert.equal(r.status, status, `${method} ${path} as ${role}: ${JSON.stringify(b)}`); assert.equal(b.error, error); return b; }

async function main() {
  process.env.ALLOW_DEMO_SEED = 'true';
  await seedReference(db);
  await db.systemFlag.upsert({where: {key: 'DEMO_DATABASE'}, create: {key: 'DEMO_DATABASE'}, update: {}});
  const fixture = await seedDemo(db);
  const users = await db.user.findMany({where: {id: {in: fixture.users.map(u => u.id)}}, include: {dbRole: true}});
  await db.user.updateMany({where: {id: {in: users.map(u => u.id)}}, data: {mustChangePassword: false}});
  for (const u of users) if (u.dbRole && !cookies[u.dbRole.name]) cookies[u.dbRole.name] = 'an-auth=' + await signSession(u.id, secret, undefined, u.sessionVersion);
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3332'], {env: {...process.env, NODE_ENV: 'production', NEXTAUTH_SECRET: secret, NEXT_TELEMETRY_DISABLED: '1', STAGING_BASIC_AUTH: 'test:test', UPLOAD_DIR: process.cwd() + '/.local-test/v0110-uploads'}, stdio: 'ignore', windowsHide: true});
  let ready = false;
  for (let i = 0; i < 150; i++) { try { await req('/cases'); ready = true; break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  assert.ok(ready, 'server startup');

  const roleId = Object.fromEntries((await db.role.findMany()).map(r => [r.name, r.id]));
  const permId = Object.fromEntries((await db.permission.findMany()).map(p => [p.key, p.id]));
  let version = 0;
  const set = async (role: string, key: string, granted: boolean, scope = 'ALL', by = 'PARTNER') => {
    const b = await good('/permissions/matrix', by, 'PATCH', {baseVersion: version, reason: `test: ${role} ${key} ${granted}`, changes: [{roleId: roleId[role], permissionId: permId[key], granted, scope}]});
    version = b.version;
  };

  // 1. A database without versions gets version 1 (baseline) on first read; the screen gets user counts.
  const matrix = await good('/permissions/matrix');
  assert.equal(matrix.version, 1);
  assert.ok(Object.values(matrix.userCounts as Record<string, number>).some(n => n > 0));
  const list = await good('/permissions/versions');
  assert.equal(list.versions.length, 1);
  assert.equal(list.versions[0].kind, 'BASELINE');
  version = 1;
  pass('first read records version 1 (baseline); matrix returns version and user counts');

  // 2. A confirmed change becomes a numbered version with reason, changes and snapshot.
  await set('EMPLOYEE', 'closeCases', false);
  const v2 = await db.permissionVersion.findUniqueOrThrow({where: {number: version}});
  assert.equal(version, 1, 'no-op save does not create a version');
  await set('EMPLOYEE', 'closeCases', true, 'OWN');
  assert.equal(version, 2);
  const saved = await db.permissionVersion.findUniqueOrThrow({where: {number: 2}});
  assert.equal(saved.reason, 'test: EMPLOYEE closeCases true');
  assert.deepEqual((saved.changes as unknown[])[0], {role: 'EMPLOYEE', permission: 'closeCases', from: {granted: false, scope: 'ALL'}, to: {granted: true, scope: 'OWN'}});
  assert.equal(((await good('/permissions/versions?number=2')).version.snapshot as Record<string, Record<string, {granted: boolean}>>).EMPLOYEE.closeCases.granted, true);
  assert.ok(v2);
  pass('a confirmed change creates version 2 with reason, from/to and a full snapshot; a no-op save creates none');

  // 3. Saving on top of an older version is refused (design §13.2 #5).
  await refused('/permissions/matrix', 'PARTNER', 'PATCH', {baseVersion: 1, changes: [{roleId: roleId.EMPLOYEE, permissionId: permId.closeCases, granted: false, scope: 'ALL'}]}, 409, 'perm.staleVersion');
  assert.equal((await db.rolePermission.findUniqueOrThrow({where: {roleId_permissionId: {roleId: roleId.EMPLOYEE, permissionId: permId.closeCases}}})).granted, true);
  pass('a save based on an older version answers 409 perm.staleVersion and changes nothing');

  // 4. Locked rows and the lockout rule.
  await refused('/permissions/matrix', 'PARTNER', 'PATCH', {baseVersion: version, changes: [{roleId: roleId.PARTNER, permissionId: permId.closeCases, granted: false, scope: 'ALL'}]}, 409, 'perm.updateRejected');
  await set('DEPARTMENT_MANAGER', 'editPermissions', true);
  await refused('/permissions/matrix', 'DEPARTMENT_MANAGER', 'PATCH', {baseVersion: version, changes: [{roleId: roleId.DEPARTMENT_MANAGER, permissionId: permId.editPermissions, granted: false, scope: 'ALL'}]}, 409, 'perm.selfLockout');
  assert.equal((await db.rolePermission.findUniqueOrThrow({where: {roleId_permissionId: {roleId: roleId.DEPARTMENT_MANAGER, permissionId: permId.editPermissions}}})).granted, true);
  await set('DEPARTMENT_MANAGER', 'editPermissions', false);
  pass('locked Partner rows refuse changes; nobody can remove permission management from their own role');

  // 5. Split keys: adding clients is its own permission.
  const created = await good('/clients', 'EMPLOYEE', 'POST', {nameAr: 'عميل اختبار الصلاحيات'});
  await set('EMPLOYEE', 'createClients', false);
  const denied = await refused('/clients', 'EMPLOYEE', 'POST', {nameAr: 'عميل ممنوع'}, 403, 'errors.forbidden');
  assert.equal(denied.permission.key, 'createClients');
  assert.equal(denied.permission.labelAr, 'إضافة عميل');
  await set('EMPLOYEE', 'createClients', true, 'OWN');
  pass('createClients decides who adds clients; the refusal names the option in both languages');

  // 6. Closing and reopening a case needs closeCases and is stamped with the version in force.
  const legalCase = (await good('/cases', 'EMPLOYEE', 'POST', {clientId: created.client.id, title: 'Close check', titleAr: 'فحص الإغلاق'})).case;
  await good('/cases/' + legalCase.id, 'EMPLOYEE', 'PUT', {status: 'CLOSED'});
  const stamps = (await good(`/stamps?entityType=Case&entityId=${legalCase.id}`, 'EMPLOYEE')).stamps;
  assert.equal(stamps.length, 1);
  assert.deepEqual([stamps[0].action, stamps[0].roleName, stamps[0].permissionKey, stamps[0].permissionVersion], ['CASE_CLOSED', 'EMPLOYEE', 'closeCases', version]);
  await set('EMPLOYEE', 'closeCases', false);
  const reopen = await refused('/cases/' + legalCase.id, 'EMPLOYEE', 'PUT', {status: 'ACTIVE'}, 403, 'errors.forbidden');
  assert.equal(reopen.permission.key, 'closeCases');
  await good('/cases/' + legalCase.id, 'EMPLOYEE', 'PUT', {title: 'Still editable'});
  await refused('/cases/' + legalCase.id, 'EMPLOYEE', 'PUT', {status: 'ARCHIVED'}, 400, 'errors.invalid');
  pass('closing needs closeCases and is stamped (role then, key, version); editing stays with manageCases; unknown status refused');

  // 7. Approvers by permission, never their own work.
  const partnerTask = (await good('/tasks', 'PARTNER', 'POST', {title: 'Partner task', titleAr: 'مهمة شريك'}, 201)).task;
  await refused(`/tasks/${partnerTask.id}/approve`, 'PARTNER', 'POST', {}, 403, 'tasks.selfApproval');
  await refused(`/tasks/${partnerTask.id}/approve`, 'DEPARTMENT_MANAGER', 'POST', {}, 403, 'errors.forbidden');
  await set('DEPARTMENT_MANAGER', 'approveTasks', true, 'ALL');
  await good(`/tasks/${partnerTask.id}/approve`, 'DEPARTMENT_MANAGER', 'POST', {});
  const taskStamp = await db.actionStamp.findFirstOrThrow({where: {entityType: 'Task', entityId: partnerTask.id}});
  assert.deepEqual([taskStamp.action, taskStamp.roleName, taskStamp.permissionVersion], ['TASK_APPROVED', 'DEPARTMENT_MANAGER', version]);
  await set('DEPARTMENT_MANAGER', 'approveTasks', false);
  pass('a Partner cannot approve their own task; a Department Manager given approveTasks can, and it is stamped');

  // 8. Deleting a work log is its own permission (template: Employee off on a new database).
  const workType = await db.workType.findFirstOrThrow();
  const log = (await good('/work-logs', 'EMPLOYEE', 'POST', {clientId: created.client.id, caseId: legalCase.id, workTypeId: workType.id, hours: 1})).log;
  const del = await refused('/work-logs/' + log.id, 'EMPLOYEE', 'DELETE', undefined, 403, 'errors.forbidden');
  assert.equal(del.permission.key, 'deleteOwnTimeEntries');
  await set('EMPLOYEE', 'deleteOwnTimeEntries', true);
  await good('/work-logs/' + log.id, 'EMPLOYEE', 'DELETE');
  assert.equal(await db.actionStamp.count({where: {entityType: 'WorkLog', entityId: log.id, action: 'WORKLOG_DELETED'}}), 1);
  pass('work-log deletion needs deleteOwnTimeEntries and is stamped');

  // 9. Firm options: numbering format and yearly restart.
  await refused('/firm-options', 'EMPLOYEE', 'GET', undefined, 403, 'errors.forbidden');
  await refused('/firm-options', 'PARTNER', 'PATCH', {numbering: {case: {format: 'X-{YYYY}-{NN}', yearly: true}}}, 400, 'firm.formatInvalid');
  await good('/firm-options', 'PARTNER', 'PATCH', {numbering: {case: {format: '{YYYY}/{NNNN}', yearly: false}}});
  const n1 = (await good('/cases', 'PARTNER', 'POST', {clientId: created.client.id, title: 'Format', titleAr: 'صيغة', openDate: '2040-02-01'})).case.caseNumber;
  const n2 = (await good('/cases', 'PARTNER', 'POST', {clientId: created.client.id, title: 'Format', titleAr: 'صيغة', openDate: '2041-02-01'})).case.caseNumber;
  assert.deepEqual([n1, n2], ['2040/0001', '2041/0002']);
  await good('/firm-options', 'PARTNER', 'PATCH', {numbering: {case: {format: 'AN-{YYYY}-{NNNN}', yearly: true}}});
  assert.ok(await db.auditLog.count({where: {action: 'FIRM_OPTIONS_UPDATE'}}) >= 2);
  pass('firm options: only offered formats; without yearly restart the count continues (2040/0001, 2041/0002); audited');

  // 10. Access follows permissions, not role names; System Admin cannot change its own task-details switch.
  await refused('/users', 'ADMIN_STAFF', 'GET', undefined, 403, 'errors.forbidden');
  await set('ADMIN_STAFF', 'manageUsers', true);
  await good('/users', 'ADMIN_STAFF');
  await set('ADMIN_STAFF', 'manageUsers', false);
  await refused('/permissions/task-context', 'SYSTEM_ADMIN', 'PATCH', {enabled: true}, 403, 'errors.forbidden');
  await good('/permissions/task-context', 'PARTNER', 'PATCH', {enabled: false});
  pass('user management follows manageUsers for any role; System Admin cannot change the switch about its own access');

  // 11. History is complete and append-only.
  const all = (await good('/permissions/versions')).versions as {number: number}[];
  assert.deepEqual(all.map(v => v.number), Array.from({length: version}, (_, i) => version - i));
  pass(`version history lists 1…${version} newest first, one per confirmed change`);

  console.log(`All ${checks} v0.11.0 permissions groups passed`);
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Integration failure'); process.exitCode = 1; }).finally(async () => { server?.kill(); await db.$disconnect(); });
