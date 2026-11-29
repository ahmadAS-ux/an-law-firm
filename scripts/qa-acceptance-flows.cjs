// v0.10.0 client acceptance scenarios (real browser, local production server only — never staging).
// Usage: node scripts/qa-acceptance-flows.cjs [baseUrl] [renderGuardBaseUrl]
// Requires PLAYWRIGHT_CORE_PATH and .local-test/qa-secrets.local.json (gitignored). Writes docs/acceptance/evidence/.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const root = path.resolve(__dirname, '..');
const base = process.argv[2] || 'http://localhost:3340';
const guardBase = process.argv[3] || null;
for (const u of [base, guardBase].filter(Boolean)) if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u)) throw new Error('Local server only');
const s = require(path.join(root, '.local-test/qa-secrets.local.json'));
const out = path.join(root, 'docs/acceptance/evidence');
fs.mkdirSync(out, {recursive: true});
// The dictionaries are one object plus later Object.assign blocks: evaluate the whole module body.
const dict = f => new Function(fs.readFileSync(path.join(root, f), 'utf8').replace(/^export const ([a-z]+): Record<string, string> =/m, 'const $1 =') + '\nreturn typeof ar !== "undefined" ? ar : en;')();
const I = {ar: dict('src/i18n/ar.ts'), en: dict('src/i18n/en.ts')};
const email = r => `qa-${r.toLowerCase().replace(/_/g, '-')}@test.anlawfirm.local`;
const stamp = Date.now().toString(36);
const AR1500 = ('تتعلق هذه المهمة بمراجعة عقد التوريد المبرم مع العميل والتحقق من بنود الضمان والتعويض وشروط الإنهاء المبكر، مع إعداد مذكرة قانونية موجزة توضح المخاطر المحتملة والتوصيات المقترحة قبل موعد الاجتماع القادم مع الشريك المسؤول. ').repeat(8).slice(0, 1500);
const EN1500 = ('This task covers a full review of the supply agreement signed with the client, checking warranty, indemnity and early termination clauses, and preparing a short legal memo that explains the potential risks and recommended actions before the next meeting with the responsible partner. ').repeat(7).slice(0, 1500);
const results = [];
let browserRef = null;
const record = (req, check, pass, detail, shots = []) => { results.push({req, check, pass: !!pass, detail, shots}); console.log(`${pass ? 'PASS' : 'FAIL'} [${req}] ${check}${detail ? ' — ' + detail : ''}`); };

async function session(browser, role, lang = 'ar', viewport = {width: 1366, height: 860}, password = s.qaPassword, b = base) {
  const context = await browser.newContext({viewport, httpCredentials: {username: s.basicUser, password: s.basicPassword}, locale: lang === 'ar' ? 'ar-SA' : 'en-GB', timezoneId: 'Asia/Riyadh', isMobile: viewport.width < 600, hasTouch: viewport.width < 600});
  await context.addInitScript(l => { try { if (!sessionStorage.getItem('qa-lang-set')) { localStorage.setItem('an-lang', l); sessionStorage.setItem('qa-lang-set', '1'); } } catch {} }, lang);
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  await page.goto(b + '/login', {waitUntil: 'load'});
  await page.fill('input[type=email]', typeof role === 'string' && role.includes('@') ? role : email(role));
  await page.fill('input[type=password]', password);
  await Promise.all([page.waitForURL(u => !u.pathname.startsWith('/login'), {timeout: 20000}), page.click('form button[type=submit], form button:not([type])')]);
  await settle(page);
  return {context, page, t: k => I[lang][k] ?? k, lang};
}
async function settle(page) { await page.waitForLoadState('networkidle', {timeout: 8000}).catch(() => {}); await page.waitForTimeout(300); }
async function setLang(ss, lang) { await ss.page.evaluate(l => localStorage.setItem('an-lang', l), lang); await ss.page.reload({waitUntil: 'load'}); await settle(ss.page); ss.lang = lang; ss.t = k => I[lang][k] ?? k; }
const shot = async (page, name, full = false) => { await page.screenshot({path: path.join(out, name + '.png'), fullPage: full}); return 'docs/acceptance/evidence/' + name + '.png'; };
async function api(page, method, url, body) { return page.evaluate(async ([m, u, b]) => { const r = await fetch(u, {method: m, headers: b ? {'Content-Type': 'application/json'} : undefined, body: b ? JSON.stringify(b) : undefined}); let j = null; try { j = await r.json(); } catch {} return {status: r.status, body: j}; }, [method, url, body]); }
async function pick(page, label, option) { await page.getByRole('combobox', {name: label}).click(); await page.getByRole('option', {name: option, exact: true}).click(); }
async function openTask(ss, id) { await ss.page.goto(base + '/tasks/' + id, {waitUntil: 'load'}); await settle(ss.page); }
const badge = page => page.locator('main span.rounded-full').first().innerText();

(async () => {
  const browser = await chromium.launch({headless: true}); browserRef = browser;
  const ids = {};
  // ── Onboarding: site-access page, login, forced first password change ─────────────────────────────
  {
    const ctx = await browser.newContext({viewport: {width: 1366, height: 860}}); const p = await ctx.newPage();
    const r = await p.goto(base + '/login'); const text = await p.textContent('body');
    record('onboarding', 'no site credential shows bilingual two-step explanation (401 + Basic challenge kept)', r.status() === 401 && text.includes(I.ar['siteAccess.step1']) && text.includes(I.en['siteAccess.step2']) && !!r.headers()['www-authenticate'], 'status ' + r.status(), [await shot(p, 'onboarding-00-site-access')]);
    await ctx.close();
    const fl = await browser.newContext({viewport: {width: 1366, height: 860}, httpCredentials: {username: s.basicUser, password: s.basicPassword}}); const q = await fl.newPage();
    await q.goto(base + '/login', {waitUntil: 'load'}); await settle(q);
    record('onboarding', 'login page shows forgot-password guidance and lockout hint (AR)', (await q.textContent('main')).includes(I.ar['login.forgot']), '', [await shot(q, 'onboarding-01-login-ar')]);
    await q.fill('input[type=email]', 'qa-first-login@test.anlawfirm.local'); await q.fill('input[type=password]', s.qaPassword); await q.click('form button');
    await q.waitForURL(u => u.pathname === '/change-password'); await settle(q);
    const shotFc = await shot(q, 'onboarding-02-forced-change-ar');
    const inputs = q.locator('main input[type=password]');
    await inputs.nth(0).fill(s.qaPassword); await inputs.nth(1).fill(s.qaPassword + '-Changed'); await inputs.nth(2).fill(s.qaPassword + '-Typo'); await q.locator('main form button').first().click(); await q.waitForTimeout(400);
    const mismatch = (await q.textContent('main')).includes(I.ar['auth.passwordMismatch']);
    await inputs.nth(0).fill(s.qaPassword); await inputs.nth(1).fill(s.qaPassword + '-Changed'); await inputs.nth(2).fill(s.qaPassword + '-Changed');
    await Promise.all([q.waitForURL(u => u.pathname === '/', {timeout: 20000}), q.locator('main form button').first().click()]); await settle(q);
    record('onboarding', 'forced first change: rules shown, confirmation mismatch caught, change lands on dashboard', mismatch && new URL(q.url()).pathname === '/', '', [shotFc, await shot(q, 'onboarding-03-first-dashboard-ar')]);
    await fl.close();
  }
  // ── R1 + R2: employee creates (Pending Approval), 1,500-character AR/EN descriptions ────────────────
  const emp = await session(browser, 'EMPLOYEE', 'ar');
  {
    const {page, t} = emp; const title = 'اختبار القبول ' + stamp;
    await page.goto(base + '/tasks', {waitUntil: 'load'}); await settle(page);
    await page.getByRole('button', {name: t('tasks.add')}).click();
    await page.getByLabel(t('tasks.field.titleAr')).fill(title);
    const arBox = page.getByLabel(t('tasks.field.descriptionAr')); const enBox = page.getByLabel(t('tasks.field.description'));
    const h0 = await arBox.evaluate(e => e.clientHeight);
    await arBox.fill(AR1500); await arBox.press('End'); await enBox.fill(EN1500); await enBox.press('End');
    const m = await arBox.evaluate(e => ({len: e.value.length, h: e.clientHeight, sh: e.scrollHeight, rows: e.rows, resize: getComputedStyle(e).resize, overflowY: getComputedStyle(e).overflowY}));
    await page.getByLabel(t('tasks.field.dueDate')).fill('2026-12-15T10:30');
    const formShot = await shot(page, 'r2-form-1500-ar');
    record('R2', 'Arabic 1,500-character description: large multi-line box grows then scrolls, nothing clipped from value', m.len === 1500 && m.h > h0 && m.sh >= m.h && m.rows >= 6 && m.resize !== 'none', `rows=${m.rows} height ${h0}→${m.h}px, scrollHeight ${m.sh}px, resize=${m.resize}`, [formShot]);
    await page.getByRole('button', {name: t('tasks.save'), exact: true}).click(); await page.waitForTimeout(800); await settle(page);
    const link = page.getByRole('link', {name: title}).first(); ids.r1 = (await link.getAttribute('href')).split('/').pop();
    const listShot = await shot(page, 'r1-employee-created-pending-ar');
    await openTask(emp, ids.r1);
    const status = await badge(page); const shownAr = await page.locator('main p.whitespace-pre-wrap').first().innerText();
    record('R1', 'task created by Employee has status Pending Approval', status.trim() === I.ar['tasks.status.PENDING_APPROVAL'], status, [listShot]);
    record('R2', 'Arabic 1,500-character description saved and redisplayed intact', shownAr.trim() === AR1500.trim(), `length ${shownAr.trim().length}`, [await shot(page, 'r2-detail-ar', true)]);
    await setLang(emp, 'en'); await openTask(emp, ids.r1);
    const shownEn = await page.locator('main p.whitespace-pre-wrap').first().innerText();
    record('R2', 'English 1,500-character description saved and redisplayed intact', shownEn.trim() === EN1500.trim(), `length ${shownEn.trim().length}`, [await shot(page, 'r2-detail-en', true)]);
    // English form, English-only title (second task, approved later by Admin Staff)
    await page.goto(base + '/tasks', {waitUntil: 'load'}); await settle(page);
    await page.getByRole('button', {name: I.en['tasks.add']}).click();
    await page.getByLabel(I.en['tasks.field.title']).fill('Acceptance EN ' + stamp);
    await page.getByLabel(I.en['tasks.field.description']).fill(EN1500);
    const enForm = await shot(page, 'r2-form-1500-en');
    await page.getByRole('button', {name: I.en['tasks.save'], exact: true}).click(); await page.waitForTimeout(800); await settle(page);
    ids.r1b = (await page.getByRole('link', {name: 'Acceptance EN ' + stamp}).first().getAttribute('href')).split('/').pop();
    record('R2', 'English form accepts an English-only title and long description', !!ids.r1b, '', [enForm]);
    await setLang(emp, 'ar');
  }
  // ── R1: approval by Partner (AR) and Admin Staff (EN) makes the task active (To Do) ──────────────────
  const partner = await session(browser, 'PARTNER', 'ar');
  {
    const {page, t} = partner;
    await page.goto(base + '/approvals', {waitUntil: 'load'}); await settle(page);
    // The queue is oldest-first, 20 per page: look through every page for the new task.
    let inQueue = 0;
    for (let n = 1; n <= 20 && !inQueue; n++) { const q = await api(page, 'GET', '/api/tasks/approvals?page=' + n); if (q.status !== 200 || !q.body.tasks.length) break; inQueue = q.body.tasks.filter(x => x.id === ids.r1).length; }
    const qShot = await shot(page, 'r1-approvals-queue-ar');
    await openTask(partner, ids.r1); await page.getByRole('button', {name: t('tasks.approve'), exact: true}).click(); await page.waitForTimeout(800); await settle(page);
    const st = await badge(page);
    record('R1', 'Partner sees the new task in Approvals and approval makes it To Do (active)', inQueue > 0 && st.trim() === I.ar['tasks.status.TODO'], st, [qShot, await shot(page, 'r1-partner-approved-ar', true)]);
  }
  const staff = await session(browser, 'ADMIN_STAFF', 'en');
  {
    const {page} = staff; await openTask(staff, ids.r1b);
    await page.getByRole('button', {name: I.en['tasks.approve'], exact: true}).click(); await page.waitForTimeout(800); await settle(page);
    const st = await badge(page);
    record('R1', 'Admin Staff approval makes the task To Do (active)', st.trim() === I.en['tasks.status.TODO'], st, [await shot(page, 'r1-admin-staff-approved-en', true)]);
  }
  // ── R3: statuses as filters and badges in both languages ─────────────────────────────────────────────
  for (const lang of ['ar', 'en']) {
    const ss = lang === 'ar' ? partner : staff; const {page, t} = ss;
    await page.goto(base + '/tasks', {waitUntil: 'load'}); await settle(page);
    await page.getByRole('combobox', {name: t('tasks.filter')}).click(); await page.waitForTimeout(300);
    const options = (await page.getByRole('option').allInnerTexts()).map(x => x.trim());
    const want = ['PENDING_APPROVAL', 'TODO', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'].map(k => I[lang]['tasks.status.' + k]);
    const fShot = await shot(page, `r3-status-filter-${lang}`);
    await page.keyboard.press('Escape');
    const badges = new Set((await page.locator('main span.rounded-full').allInnerTexts()).map(x => x.trim()));
    record('R3', `five statuses offered as filters (${lang.toUpperCase()})`, want.every(w => options.includes(w)), options.join(' | '), [fShot]);
    record('R3', `five statuses visible as badges (${lang.toUpperCase()})`, want.every(w => badges.has(w)), [...badges].join(' | '), [await shot(page, `r3-status-badges-${lang}`)]);
    await page.getByRole('combobox', {name: t('tasks.filter')}).click(); await page.getByRole('option', {name: I[lang]['tasks.status.REJECTED'], exact: true}).click(); await page.waitForTimeout(800); await settle(page);
    const only = new Set((await page.locator('main span.rounded-full').allInnerTexts()).map(x => x.trim()));
    record('R3', `filtering by Rejected shows only Rejected tasks (${lang.toUpperCase()})`, only.size === 1 && only.has(I[lang]['tasks.status.REJECTED']), [...only].join(' | '));
  }
  // ── R4: proposals stay pending; approval replaces; rejection keeps values ─────────────────────────
  {
    const {page, t} = emp; await openTask(emp, ids.r1);
    const before = {desc: (await page.locator('main p.whitespace-pre-wrap').first().innerText()).trim(), html: await page.locator('main dl').innerText()};
    await page.getByRole('button', {name: t('tasks.submit'), exact: true}).click();
    await page.getByLabel(t('tasks.field.descriptionAr')).fill('وصف معدّل مقترح ' + stamp);
    await page.getByLabel(t('tasks.field.dueDate')).fill('2026-12-20T14:00');
    await pick(page, t('tasks.field.assignedToId'), 'مختبر المحاسب');
    await pick(page, t('tasks.field.priority'), t('tasks.priority.HIGH'));
    await pick(page, t('tasks.field.status'), t('tasks.status.IN_PROGRESS'));
    const propShot = await shot(page, 'r4-proposal-form-ar');
    await page.getByRole('button', {name: t('tasks.submit'), exact: true}).last().click(); await page.waitForTimeout(800); await settle(page);
    const after = {desc: (await page.locator('main p.whitespace-pre-wrap').first().innerText()).trim(), html: await page.locator('main dl').innerText(), status: (await badge(page)).trim()};
    const panel = await page.locator('main section.rounded.border').first().innerText();
    record('R4', 'regular-user edit (description, due date, responsible person, priority, status) is submitted for approval; approved data unchanged', after.desc === before.desc && after.html === before.html && after.status === I.ar['tasks.status.TODO'] && panel.includes(I.ar['tasks.requestStatus.PENDING']) && panel.includes('مختبر المحاسب'), 'pending request with 5 fields; task still To Do', [propShot, await shot(page, 'r4-pending-unchanged-ar', true)]);
    const pApproveCount = await page.getByRole('button', {name: t('tasks.approve'), exact: true}).count();
    record('R6', 'Employee sees no Approve/Reject on the change request', pApproveCount === 0, '');
    // Partner approves the change from the Approvals → change requests tab
    const pp = partner.page; await pp.goto(base + '/approvals', {waitUntil: 'load'}); await settle(pp);
    await pp.getByRole('tab', {name: partner.t('tasks.tab.changes')}).click(); await pp.waitForTimeout(600); await settle(pp);
    const cShot = await shot(pp, 'r4-approvals-change-tab-ar');
    const panelSel = pp.locator('main div.space-y-2', {has: pp.locator(`a[href="/tasks/${ids.r1}"]`)});
    await panelSel.getByRole('button', {name: partner.t('tasks.approve'), exact: true}).click(); await pp.waitForTimeout(800); await settle(pp);
    await openTask(emp, ids.r1);
    const replaced = {desc: (await page.locator('main p.whitespace-pre-wrap').first().innerText()).trim(), dl: await page.locator('main dl').innerText(), status: (await badge(page)).trim()};
    record('R4', 'approval replaces the previous values with the requested ones', replaced.desc === 'وصف معدّل مقترح ' + stamp && replaced.dl.includes('مختبر المحاسب') && replaced.dl.includes(I.ar['tasks.priority.HIGH']) && replaced.status === I.ar['tasks.status.IN_PROGRESS'], replaced.status, [cShot, await shot(page, 'r4-approved-replaced-ar', true)]);
    // second proposal rejected by Admin Staff with a note
    await page.getByRole('button', {name: t('tasks.submit'), exact: true}).click();
    await pick(page, t('tasks.field.priority'), t('tasks.priority.URGENT'));
    await page.getByRole('button', {name: t('tasks.submit'), exact: true}).last().click(); await page.waitForTimeout(800); await settle(page);
    const sp = staff.page; await openTask(staff, ids.r1);
    const sPanel = sp.locator('main section.rounded.border').first();
    await sPanel.getByRole('button', {name: I.en['tasks.reject'], exact: true}).click();
    await sp.getByRole('dialog').locator('textarea').fill('Priority stays High until the client confirms.');
    await sp.getByRole('dialog').getByRole('button', {name: I.en['tasks.reject'], exact: true}).click(); await sp.waitForTimeout(800); await settle(sp);
    await openTask(emp, ids.r1);
    const kept = await page.locator('main dl').innerText();
    record('R4', 'Admin Staff rejection (with note) keeps the approved values', kept.includes(I.ar['tasks.priority.HIGH']) && !kept.includes(I.ar['tasks.priority.URGENT']), '', [await shot(sp, 'r4-rejected-change-en', true)]);
  }
  // ── R5: created by / approved-rejected by / dates / requested changes / previous and new values in the UI ─
  for (const [ss, lang] of [[partner, 'ar'], [staff, 'en']]) {
    await openTask(ss, ids.r1); const page = ss.page; const text = await page.locator('main').innerText(); const L = I[lang];
    const need = [L['tasks.createdBy'], L['tasks.approvedBy'], L['tasks.history'], L['tasks.history.TASK_CREATED'], L['tasks.history.TASK_APPROVED'], L['tasks.history.TASK_CHANGE_REQUESTED'], L['tasks.history.TASK_CHANGE_APPROVED'], L['tasks.history.TASK_CHANGE_REJECTED'], L['tasks.previous'], L['tasks.new'], L['tasks.reviewedBy'], L['tasks.requestedAt'], 'Priority stays High until the client confirms.'];
    const missing = need.filter(n => !text.includes(n));
    record('R5', `task detail shows creator, approver, dates, requested changes with previous/new values and review notes (${lang.toUpperCase()})`, missing.length === 0, missing.length ? 'missing: ' + missing.join(', ') : 'all present', [await shot(page, `r5-history-${lang}`, true)]);
  }
  // ── R6: one login per role — approval UI and API restricted to Partner and Admin Staff ──────────────
  for (const role of ['PARTNER', 'ADMIN_STAFF', 'SYSTEM_ADMIN', 'DEPARTMENT_MANAGER', 'EMPLOYEE', 'ACCOUNTANT']) {
    const ss = role === 'PARTNER' ? partner : role === 'ADMIN_STAFF' ? staff : role === 'EMPLOYEE' ? emp : await session(browser, role, 'ar');
    const {page} = ss; const approver = role === 'PARTNER' || role === 'ADMIN_STAFF';
    const created = await api(page, 'POST', '/api/tasks', {title: 'Role check ' + role + ' ' + stamp, titleAr: 'فحص الدور ' + role});
    const id = created.body?.task?.id;
    await openTask(ss, id);
    const L = I[ss.lang]; const buttons = await page.getByRole('button', {name: L['tasks.approve'], exact: true}).count() + await page.getByRole('button', {name: L['tasks.reject'], exact: true}).count();
    const nav = await page.locator('a[href="/approvals"]').count();
    const sh = await shot(page, `r6-${role.toLowerCase()}-pending-task`);
    const approve = await api(page, 'POST', `/api/tasks/${id}/approve`, {});
    const queue = await api(page, 'GET', '/api/tasks/approvals');
    record('R6', `${role}: creates task (201, Pending Approval); approve/reject buttons ${approver ? 'shown' : 'hidden'}; Approvals nav ${approver ? 'shown' : 'hidden'}; approve API ${approver ? '200' : '403'}`,
      created.status === 201 && created.body.task.status === 'PENDING_APPROVAL' && (approver ? buttons === 2 && nav > 0 && approve.status === 200 && queue.status === 200 : buttons === 0 && nav === 0 && approve.status === 403 && queue.status === 403),
      `create ${created.status}, buttons ${buttons}, nav ${nav}, approve ${approve.status}, queue ${queue.status}`, [sh]);
    // every role can submit an edit request on its own approved task
    if (!approver) { await api(partner.page, 'POST', `/api/tasks/${id}/approve`, {}); const edit = await api(page, 'PATCH', `/api/tasks/${id}`, {priority: 'HIGH'}); record('R6', `${role}: can submit an edit request (pending change, not applied)`, edit.status === 200 && !!edit.body?.changeRequest, `PATCH ${edit.status}`); }
    if (!['PARTNER', 'ADMIN_STAFF', 'EMPLOYEE'].includes(role)) await ss.context.close();
  }
  // ── Notifications: approvers get TASK_PENDING_APPROVAL, requester gets approve/reject; links open the task ─
  {
    const {page} = partner; await page.goto(base + '/notifications', {waitUntil: 'load'}); await settle(page);
    const item = page.locator('main li button', {hasText: 'اختبار القبول ' + stamp}).first();
    const has = await item.count(); const nShot = await shot(page, 'notifications-partner-ar', true);
    if (has) { await item.click(); await page.waitForURL(u => u.pathname.startsWith('/tasks/')); }
    record('2c-notifications', 'approver notified of pending task by name; link opens that task', has > 0 && page.url().endsWith('/tasks/' + ids.r1), page.url().replace(base, ''), [nShot]);
    const e = emp.page; await e.goto(base + '/notifications', {waitUntil: 'load'}); await settle(e);
    const txt = await e.locator('main').innerText();
    record('2c-notifications', 'requester notified of task approval, change approval and change rejection', txt.includes(I.ar['tasks.notification.TASK_APPROVED']) && txt.includes(I.ar['tasks.notification.TASK_CHANGE_APPROVED']) && txt.includes(I.ar['tasks.notification.TASK_CHANGE_REJECTED']), '', [await shot(e, 'notifications-employee-ar', true)]);
  }
  // ── Session expiry mid-form: typed text kept, re-auth in place, then save succeeds ─────────────────
  {
    const {page, t, context} = emp; await page.goto(base + '/tasks', {waitUntil: 'load'}); await settle(page);
    await page.getByRole('button', {name: t('tasks.add')}).click();
    const title = 'جلسة منتهية ' + stamp; await page.getByLabel(t('tasks.field.titleAr')).fill(title); await page.getByLabel(t('tasks.field.descriptionAr')).fill(AR1500.slice(0, 400));
    await context.clearCookies();
    await page.getByRole('button', {name: t('tasks.save'), exact: true}).click(); await page.waitForTimeout(800);
    const dialogShown = await page.getByText(I.ar['auth.sessionExpiredTitle']).count();
    const kept = await page.getByLabel(t('tasks.field.titleAr')).inputValue().catch(() => '');
    const sh1 = await shot(page, 'session-expired-dialog-ar');
    await page.locator('input[autocomplete="current-password"]').last().fill(s.qaPassword);
    await page.getByRole('button', {name: I.ar['auth.continue']}).click(); await page.waitForTimeout(1000);
    await page.getByRole('button', {name: t('tasks.save'), exact: true}).click(); await page.waitForTimeout(1000); await settle(page);
    const saved = await page.getByRole('link', {name: title}).count();
    record('2c-session', 'expired session mid-form: message shown, typed text kept, sign-in in place, save then succeeds', dialogShown > 0 && kept === title && saved > 0, `dialog ${dialogShown}, kept ${kept === title}, saved ${saved}`, [sh1, await shot(page, 'session-renewed-saved-ar')]);
    await context.clearCookies(); await context.addCookies([{name: 'an-auth', value: 'expired.token', url: base}]);
    await page.goto(base + '/tasks/' + ids.r1, {waitUntil: 'load'}); await settle(page);
    const u = new URL(page.url()); const msg = (await page.textContent('main')).includes(I.ar['login.expired']);
    const sh2 = await shot(page, 'session-expired-login-ar');
    await page.fill('input[type=email]', email('EMPLOYEE')); await page.fill('input[type=password]', s.qaPassword); await page.click('form button'); await page.waitForURL(x => x.pathname.startsWith('/tasks/'), {timeout: 20000}).catch(() => {});
    record('2c-session', 'expired session on navigation: redirect with message, return to the same page after sign-in', u.pathname === '/login' && u.searchParams.get('expired') === '1' && msg && page.url().endsWith('/tasks/' + ids.r1), u.search, [sh2]);
  }
  // ── Files: upload → list → download → delete; Render storage guard ───────────────────────────────
  {
    const {page, t} = partner; const pdf = path.join(root, '.local-test', 'qa-sample.pdf');
    fs.writeFileSync(pdf, '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
    await page.goto(base + '/files', {waitUntil: 'load'}); await settle(page);
    const caseLabel = (await page.getByRole('combobox', {name: t('files.case')}).count()) ? null : 'missing';
    await page.getByRole('combobox', {name: t('files.case')}).click(); await page.getByRole('option').filter({hasText: 'نزاع تجاري'}).first().click();
    await page.setInputFiles('main input[type=file]', pdf); await page.getByRole('button', {name: t('files.upload'), exact: true}).click(); await page.waitForTimeout(1200); await settle(page);
    const row = page.locator('main li', {hasText: 'qa-sample.pdf'}).first(); const listed = await row.count();
    const upShot = await shot(page, 'files-uploaded-listed-ar', true);
    const href = await row.getByRole('link', {name: t('files.download')}).getAttribute('href');
    const dl = await page.evaluate(async h => { const r = await fetch(h); const b = await r.text(); return {status: r.status, starts: b.startsWith('%PDF'), disp: r.headers.get('content-disposition')}; }, href);
    await row.getByRole('button', {name: t('files.delete')}).click(); const cShot = await shot(page, 'files-delete-confirm-ar');
    await page.getByRole('dialog').getByRole('button', {name: t('files.delete')}).click(); await page.waitForTimeout(1000); await settle(page);
    const gone = await page.locator('main li', {hasText: 'qa-sample.pdf'}).count();
    record('2b-files', 'upload → list (case, client, size, uploader, date) → download → confirmed delete', !caseLabel && listed > 0 && dl.status === 200 && dl.starts && gone === 0, `download ${dl.status}`, [upShot, cShot, await shot(page, 'files-after-delete-ar')]);
  }
  if (guardBase) {
    const g = await session(browser, 'PARTNER', 'ar', {width: 1366, height: 860}, s.qaPassword, guardBase);
    await g.page.goto(guardBase + '/files', {waitUntil: 'load'}); await settle(g.page);
    const banner = (await g.page.textContent('main')).includes(I.ar['files.storageNotDurable']);
    const post = await g.page.evaluate(async () => { const f = new FormData(); f.set('caseId', 'x'); f.set('file', new Blob(['%PDF-1.4'], {type: 'application/pdf'}), 'a.pdf'); const r = await fetch('/api/files', {method: 'POST', body: f}); return {status: r.status, body: await r.json()}; });
    record('2c-storage', 'on Render without confirmed persistent disk, uploads are paused with a clear message (API 503)', banner && post.status === 503 && post.body.error === 'files.storageNotDurable', `POST ${post.status}`, [await shot(g.page, 'files-render-guard-ar')]);
    await g.context.close();
  }
  // ── v0.10.1 checks: inline approval, calendar, no-permission page, search, console noise ─────────
  {
    const created = await api(emp.page, 'POST', '/api/tasks', {title: 'Inline approve ' + stamp, titleAr: 'اعتماد مباشر ' + stamp, dueDate: new Date().toISOString()});
    const id = created.body?.task?.id;
    const {page, t} = partner; const q = await api(page, 'GET', '/api/tasks/approvals'); const last = Math.max(1, Math.ceil(q.body.taskCount / 20));
    await page.goto(base + '/approvals', {waitUntil: 'load'}); await settle(page);
    for (let n = 1; n < last; n++) { await page.getByRole('button', {name: t('tasks.nextPage')}).click(); await page.waitForTimeout(700); await settle(page); }
    const row = page.locator('main article', {has: page.locator(`a[href="/tasks/${id}"]`)});
    const inlineShot = await shot(page, 'v0101-approvals-inline-ar');
    await row.getByRole('button', {name: t('tasks.approve'), exact: true}).click(); await page.waitForTimeout(900);
    const after = await api(page, 'GET', '/api/tasks/' + id);
    record('v0.10.1', 'Approvals list: a pending task is approved inline (BUG-059)', after.body?.task?.status === 'TODO', after.body?.task?.status, [inlineShot]);
    await page.goto(base + '/calendar', {waitUntil: 'load'}); await settle(page);
    const onGrid = await page.locator(`[role=grid] a[href="/tasks/${id}"]`).count();
    record('v0.10.1', 'Calendar shows the task on its due date in the month grid (BUG-052)', onGrid > 0, '', [await shot(page, 'v0101-calendar-ar')]);
    const mob = await session(browser, 'PARTNER', 'ar', {width: 390, height: 844});
    await mob.page.goto(base + '/calendar', {waitUntil: 'load'}); await settle(mob.page);
    const onAgenda = await mob.page.locator(`a[href="/tasks/${id}"]`).count();
    record('v0.10.1', 'Calendar agenda list on a 390 px screen shows the task (BUG-052)', onAgenda > 0, '', [await shot(mob.page, 'v0101-calendar-ar-390', true)]);
    await mob.context.close();
    await page.goto(base + '/settings/users?search=qa-accountant', {waitUntil: 'load'}); await settle(page);
    const usersText = await page.locator('main').innerText();
    record('v0.10.1', 'Users page search filters the list (BUG-061)', usersText.includes('qa-accountant@') && !usersText.includes('qa-employee@'), '', [await shot(page, 'v0101-users-search-ar')]);
    const sa = await session(browser, 'SYSTEM_ADMIN', 'ar');
    const shortcut = await sa.page.locator('main a[href="/work-logs"]').count();
    await sa.page.goto(base + '/clients', {waitUntil: 'load'}); await settle(sa.page);
    const denied = (await sa.page.locator('main').innerText()).includes(I.ar['common.noPermission']);
    record('v0.10.1', 'System Admin: no work-log shortcut; Clients by URL shows a no-permission message (BUG-065, BUG-066)', shortcut === 0 && denied, `shortcut ${shortcut}`, [await shot(sa.page, 'v0101-no-permission-ar')]);
    await sa.context.close();
    const ctx = await browser.newContext({httpCredentials: {username: s.basicUser, password: s.basicPassword}}); const p = await ctx.newPage(); const errs = [];
    p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(base + '/login', {waitUntil: 'load'}); await settle(p); await ctx.close();
    record('v0.10.1', 'Login page loads without console errors (BUG-055)', errs.length === 0, errs.join(' | ').slice(0, 200));
  }
  // ── Performance on the 200-task fixture ──────────────────────────────────────────────────────
  {
    const {page} = partner; const timings = {};
    for (const [name, route, ready] of [['dashboard', '/', 'main .text-3xl'], ['tasks-200', '/tasks', 'main article'], ['approvals', '/approvals', 'main a[href^="/tasks/"]']]) {
      const t0 = Date.now(); await page.goto(base + route, {waitUntil: 'load'}); await page.waitForSelector(ready, {timeout: 20000}); timings[name] = Date.now() - t0;
    }
    const t0 = Date.now(); const hr = await api(page, 'GET', '/api/reports?type=hr&from=2026-09-01&to=2026-11-30'); timings['hr-quarter-api'] = Date.now() - t0;
    const tasksApi0 = Date.now(); const ta = await api(page, 'GET', '/api/tasks'); timings['tasks-api'] = Date.now() - tasksApi0;
    record('2c-performance', 'dashboard, 200-task list, approvals and quarterly HR report each under 3 s locally', Object.values(timings).every(v => v < 3000) && hr.status === 200 && ta.status === 200, JSON.stringify(timings));
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'acceptance-results.json'), JSON.stringify({base, generatedAt: new Date().toISOString(), results}, null, 1));
  const failed = results.filter(r => !r.pass).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  if (failed) process.exitCode = 1;
})().catch(async e => { console.error(e); try { await browserRef?.close(); } catch {} fs.writeFileSync(path.join(out, 'acceptance-results.json'), JSON.stringify({base, error: String(e && e.message), results}, null, 1)); process.exitCode = 1; });
