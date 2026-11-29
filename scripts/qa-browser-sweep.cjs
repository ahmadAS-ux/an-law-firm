// v0.10.0 local browser sweep (QA evidence). Local production server only — never staging.
// Usage: node scripts/qa-browser-sweep.cjs <phase> [baseUrl]
// Requires PLAYWRIGHT_CORE_PATH (an installed playwright-core) and .local-test/qa-secrets.local.json (gitignored).
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_CORE_PATH || 'playwright-core');
const root = path.resolve(__dirname, '..');
const phase = process.argv[2] || 'before';
const base = process.argv[3] || 'http://localhost:3340';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw new Error('Local server only');
const s = require(path.join(root, '.local-test/qa-secrets.local.json'));
const out = path.join(root, 'docs/qa/evidence', phase);
fs.mkdirSync(out, {recursive: true});
const ROLES = ['PARTNER', 'ADMIN_STAFF', 'SYSTEM_ADMIN', 'DEPARTMENT_MANAGER', 'EMPLOYEE', 'ACCOUNTANT'];
const email = r => `qa-${r.toLowerCase().replace(/_/g, '-')}@test.anlawfirm.local`;
const ALL_ROUTES = ['/', '/clients', '/cases', '/matters', '/tasks', '/approvals', '/work-logs', '/work-logs/my-logs', '/work-logs/dashboard', '/calendar', '/files', '/services', '/hr-reports', '/audit-log', '/conflict-check', '/notifications', '/settings', '/settings/users', '/settings/permissions', '/settings/departments', '/users'];
// QA_ROUTES=/calendar,/settings limits a re-check to a few routes.
const ROUTES = process.env.QA_ROUTES ? process.env.QA_ROUTES.split(',') : ALL_ROUTES;
const report = {phase, base, generatedAt: new Date().toISOString(), runs: []};

function latinScan() {
  const found = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const text = (n.textContent || '').trim();
    if (!/[A-Za-z]{2,}/.test(text)) continue;
    const el = n.parentElement;
    if (!el || el.closest('script,style,noscript,bdi,[dir="ltr"],code,[aria-hidden="true"],[data-sonner-toaster]')) continue;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') continue;
    found.add(text.slice(0, 90));
  }
  for (const el of document.querySelectorAll('input[placeholder],textarea[placeholder]')) if (/[A-Za-z]{3,}/.test(el.placeholder) && el.closest('[dir="ltr"],bdi') === null && el.getAttribute('dir') !== 'ltr') found.add('placeholder: ' + el.placeholder);
  return [...found];
}
function layoutScan() {
  const overflow = document.documentElement.scrollWidth - window.innerWidth;
  const unlabeled = [...document.querySelectorAll('button,a[href],[role="button"]')].filter(b => {
    const r = b.getBoundingClientRect(); if (!r.width || !r.height) return false;
    return !(b.textContent || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title');
  }).length;
  const unlabeledInputs = [...document.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(i => {
    const r = i.getBoundingClientRect(); if (!r.width) return false;
    return !i.labels?.length && !i.getAttribute('aria-label') && !i.getAttribute('aria-labelledby');
  }).length;
  return {overflow, unlabeledButtons: unlabeled, unlabeledInputs, h1: [...document.querySelectorAll('h1')].map(h => h.textContent.trim()).slice(0, 3)};
}

async function settle(page) { const ok = await page.waitForLoadState('networkidle', {timeout: 8000}).then(() => true, () => false); await page.waitForTimeout(300); return ok; }

async function session(browser, role, lang, viewport) {
  const context = await browser.newContext({viewport, httpCredentials: {username: s.basicUser, password: s.basicPassword}, locale: lang === 'ar' ? 'ar-SA' : 'en-GB', timezoneId: 'Asia/Riyadh', deviceScaleFactor: 1, isMobile: viewport.width < 600, hasTouch: viewport.width < 600});
  await context.addInitScript(l => { try { localStorage.setItem('an-lang', l); } catch {} }, lang);
  const page = await context.newPage();
  const consoleErrors = []; const badResponses = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => consoleErrors.push('pageerror: ' + String(e.message).slice(0, 200)));
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) badResponses.push(r.status() + ' ' + r.request().method() + ' ' + r.url().slice(base.length)); });
  await page.goto(base + '/login', {waitUntil: 'load'});
  await page.fill('input[type=email]', email(role));
  await page.fill('input[type=password]', s.qaPassword);
  await Promise.all([page.waitForURL(u => !u.pathname.startsWith('/login'), {timeout: 20000}), page.click('form button')]);
  await settle(page);
  return {context, page, consoleErrors, badResponses};
}

async function visit(ss, route, shot) {
  ss.consoleErrors.length = 0; ss.badResponses.length = 0;
  const t0 = Date.now();
  const res = await ss.page.goto(base + route, {waitUntil: 'load', timeout: 30000});
  const idle = await settle(ss.page);
  const ms = Date.now() - t0;
  const lang = await ss.page.evaluate(() => document.documentElement.lang);
  const latin = lang === 'ar' ? await ss.page.evaluate(latinScan) : [];
  const layout = await ss.page.evaluate(layoutScan);
  if (shot) await ss.page.screenshot({path: path.join(out, shot + '.png')});
  return {route, idle, status: res ? res.status() : null, finalPath: new URL(ss.page.url()).pathname, ms, lang, latin, layout, consoleErrors: [...ss.consoleErrors], badResponses: [...ss.badResponses]};
}

(async () => {
  const browser = await chromium.launch({headless: true});
  // 0. First contact without the site-access credential.
  {
    const ctx = await browser.newContext({viewport: {width: 1366, height: 860}});
    const p = await ctx.newPage();
    const r = await p.goto(base + '/login');
    report.noBasicAuth = {status: r.status(), body: (await p.textContent('body')).trim().slice(0, 200), wwwAuthenticate: r.headers()['www-authenticate'] || null};
    await p.screenshot({path: path.join(out, '00-no-site-access.png')});
    await ctx.close();
  }
  const plan = [];
  for (const role of ROLES) plan.push({role, lang: 'ar', viewport: {width: 1366, height: 860}, shots: role === 'PARTNER' || role === 'EMPLOYEE' ? 'all' : ['/', '/tasks']});
  for (const role of ['PARTNER', 'EMPLOYEE']) plan.push({role, lang: 'en', viewport: {width: 1366, height: 860}, shots: 'all'});
  for (const role of ['PARTNER', 'EMPLOYEE']) for (const lang of ['ar', 'en']) plan.push({role, lang, viewport: {width: 390, height: 844}, shots: ['/', '/tasks', '/approvals', '/files', '/clients', '/notifications', '/settings/users']});
  for (const run of plan) {
    const tag = `${run.role.toLowerCase()}-${run.lang}-${run.viewport.width}`;
    const ss = await session(browser, run.role, run.lang, run.viewport);
    const landing = {path: new URL(ss.page.url()).pathname};
    const sidebar = await ss.page.evaluate(() => [...document.querySelectorAll('aside a, nav a')].map(a => a.getAttribute('href')).filter(Boolean));
    const pages = [];
    for (const route of ROUTES) {
      const shot = run.shots === 'all' || run.shots.includes(route) ? `${tag}${route === '/' ? '-dashboard' : route.replace(/\//g, '-')}` : null;
      try { pages.push(await visit(ss, route, shot)); } catch (e) { pages.push({route, error: String(e.message).slice(0, 200)}); }
    }
    // First task detail page from the list.
    try {
      await ss.page.goto(base + '/tasks', {waitUntil: 'load'}); await settle(ss.page);
      const href = await ss.page.getAttribute('main a[href^="/tasks/"]', 'href');
      if (href) pages.push(await visit(ss, href, run.shots === 'all' ? `${tag}-task-detail` : null));
    } catch (e) { pages.push({route: '/tasks/<first>', error: String(e.message).slice(0, 200)}); }
    report.runs.push({role: run.role, lang: run.lang, viewport: run.viewport, landing, sidebar: [...new Set(sidebar)], pages});
    await ss.context.close();
    process.stdout.write(`done ${tag}\n`);
  }
  await browser.close();
  fs.writeFileSync(path.join(out, 'sweep-report.json'), JSON.stringify(report, null, 1));
  console.log('report written');
})().catch(e => { console.error(e); process.exitCode = 1; });
