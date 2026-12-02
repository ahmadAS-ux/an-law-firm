// v0.10.3 BUG-074 HTTP harness: case and matter numbers by year, yearly restart, simultaneous saves, firm format.
// Disposable local database only (127.0.0.1:55437), like the other harnesses. Starts its own production server.
import assert from 'node:assert/strict';
import {spawn, type ChildProcess} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import {seedReference} from '../prisma/seed/reference';
import {seedDemo} from '../prisma/seed/demo';
import {signSession} from '../src/lib/session-token';
import {riyadhYear} from '../src/lib/record-number';

const url = new URL(process.env.DATABASE_URL ?? '');
if (url.hostname !== '127.0.0.1' || url.port !== '55437') throw new Error('Disposable local database required');
const db = new PrismaClient({datasourceUrl: process.env.DATABASE_URL});
const secret = 'local-v0103-numbering-signing-secret';
const origin = 'http://127.0.0.1:3331';
const basic = 'Basic ' + Buffer.from('test:test').toString('base64');
let server: ChildProcess | undefined;
let checks = 0;
const pass = (s: string) => console.log(`PASS ${++checks}: ${s}`);
let cookie = '';
const req = (path: string, method = 'GET', body?: unknown) => fetch(origin + '/api' + path, {method, headers: {Authorization: basic, Cookie: cookie, ...(body ? {'Content-Type': 'application/json'} : {})}, body: body ? JSON.stringify(body) : undefined, redirect: 'manual'});
async function make(kind: 'cases' | 'matters', body: Record<string, unknown>) {
  const r = await req('/' + kind, 'POST', body);
  const b = await r.json();
  assert.equal(r.status, 200, kind + ' ' + JSON.stringify(b));
  return kind === 'cases' ? b.case.caseNumber as string : b.matter.matterNumber as string;
}

async function main() {
  process.env.ALLOW_DEMO_SEED = 'true';
  await seedReference(db);
  await db.systemFlag.upsert({where: {key: 'DEMO_DATABASE'}, create: {key: 'DEMO_DATABASE'}, update: {}});
  const fixture = await seedDemo(db);
  const partner = await db.user.findFirstOrThrow({where: {id: {in: fixture.users.map(u => u.id)}, dbRole: {name: 'PARTNER'}}});
  await db.user.update({where: {id: partner.id}, data: {mustChangePassword: false}});
  cookie = 'an-auth=' + await signSession(partner.id, secret, undefined, partner.sessionVersion);
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3331'], {env: {...process.env, NODE_ENV: 'production', NEXTAUTH_SECRET: secret, NEXT_TELEMETRY_DISABLED: '1', STAGING_BASIC_AUTH: 'test:test', UPLOAD_DIR: process.cwd() + '/.local-test/v0103-uploads'}, stdio: 'ignore', windowsHide: true});
  let ready = false;
  for (let i = 0; i < 150; i++) { try { await req('/cases'); ready = true; break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  assert.ok(ready, 'server startup');
  const client = await db.client.findFirstOrThrow({where: {deletedAt: null}});
  const department = await db.department.findFirstOrThrow();
  const base = {clientId: client.id, title: 'Numbering check', titleAr: 'فحص الترقيم'};

  // 1. A case opened today gets this year's number in the existing style.
  const thisYear = riyadhYear(new Date());
  const today = await make('cases', base);
  assert.match(today, new RegExp(`^AN-${thisYear}-\\d{4,}$`));
  pass(`a case opened today is numbered AN-${thisYear}-NNNN (${today})`);

  // 2. The year comes from the opening date, and the count restarts for a new year.
  const a = await make('cases', {...base, openDate: '2031-01-01'});
  const b = await make('cases', {...base, openDate: '2031-12-31'});
  const c = await make('cases', {...base, openDate: '2032-01-01'});
  assert.deepEqual([a, b, c], ['AN-2031-0001', 'AN-2031-0002', 'AN-2032-0001']);
  pass('opening date sets the year; each year starts again at 0001 (2031-0001, 2031-0002, 2032-0001)');

  // 3. Five saves at the same moment get five different numbers with no gaps.
  const burst = await Promise.all(Array.from({length: 5}, () => make('cases', {...base, openDate: '2033-06-01'})));
  assert.deepEqual([...burst].sort(), ['AN-2033-0001', 'AN-2033-0002', 'AN-2033-0003', 'AN-2033-0004', 'AN-2033-0005']);
  pass('five simultaneous saves get 2033-0001…0005, no duplicates, no gaps');

  // 4. A firm format stored as a firm option is used; an invalid one falls back to the default.
  await db.systemFlag.upsert({where: {key: 'CASE_NUMBER_FORMAT'}, create: {key: 'CASE_NUMBER_FORMAT', value: '{YYYY}/{NNNN}'}, update: {value: '{YYYY}/{NNNN}'}});
  const custom = await make('cases', {...base, openDate: '2034-03-01'});
  await db.systemFlag.update({where: {key: 'CASE_NUMBER_FORMAT'}, data: {value: 'no-year-{NN}'}});
  const fallback = await make('cases', {...base, openDate: '2034-03-02'});
  await db.systemFlag.update({where: {key: 'CASE_NUMBER_FORMAT'}, data: {value: 'AN-{YYYY}-{NNNN}'}});
  assert.deepEqual([custom, fallback], ['2034/0001', 'AN-2034-0001']);
  pass('a stored format ({YYYY}/{NNNN} → 2034/0001) is used; an invalid one falls back to AN-YYYY-NNNN');

  // 5. Existing numbers are never changed, and an invalid opening date is refused with a key.
  assert.equal((await db.case.findFirstOrThrow({where: {caseNumber: a}})).caseNumber, 'AN-2031-0001');
  const bad = await req('/cases', 'POST', {...base, openDate: 'not-a-date'});
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error, 'errors.invalid');
  pass('earlier numbers stay as they were; an invalid opening date answers 400 errors.invalid');

  // 6. Matters follow the same rule with their own prefix.
  const m1 = await make('matters', {...base, departmentId: department.id});
  assert.match(m1, new RegExp(`^MTR-${thisYear}-\\d{4,}$`));
  pass(`a matter created today is numbered MTR-${thisYear}-NNNN (${m1})`);

  console.log(`All ${checks} v0.10.3 numbering groups passed`);
}
main().catch(e => { console.error(e instanceof Error ? e.message : 'Integration failure'); process.exitCode = 1; }).finally(async () => { server?.kill(); await db.$disconnect(); });
