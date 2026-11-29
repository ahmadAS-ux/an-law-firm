// Summarises docs/qa/evidence/{before,after}/sweep-report.json into a markdown table (v0.10.0 QA audit).
const path = require('node:path');
const load = p => require(path.resolve(__dirname, '..', 'docs/qa/evidence', p, 'sweep-report.json'));
function metrics(r) {
  const pages = r.runs.flatMap(run => run.pages.map(p => ({...p, run})));
  const visited = pages.filter(p => !p.error);
  const httpErrors = visited.reduce((n, p) => n + (p.badResponses || []).length, 0);
  const consoleErrors = visited.reduce((n, p) => n + (p.consoleErrors || []).length, 0);
  const logo400 = visited.filter(p => (p.badResponses || []).some(x => x.includes('_next/image'))).length;
  const forbidden = new Set(visited.flatMap(p => (p.badResponses || []).filter(x => /^40[34] /.test(x)).map(x => p.run.role + ' ' + p.route + ' → ' + x)));
  const slow = visited.filter(p => p.ms > 3000).map(p => `${p.run.role}/${p.run.lang}/${p.run.viewport.width} ${p.route} ${p.ms}ms`);
  const overflow = visited.filter(p => (p.layout?.overflow ?? 0) > 2).length;
  const ignore = /^(English|AN|QA|العربية)$/;
  const latin = new Set(r.runs.filter(x => x.lang === 'ar').flatMap(run => run.pages.flatMap(p => (p.latin || []).filter(s => !ignore.test(s) && !/^(QA |Demo |Volume |Al-Fulani|Commercial dispute|DEMO-|QA-|cmx|placeholder: بحث)/.test(s)).map(s => (p.route.startsWith('/tasks/') ? '/tasks/[id]' : p.route) + ': ' + s))));
  const tasksMs = visited.filter(p => p.route === '/tasks').map(p => p.ms);
  return {routes: visited.length, errors: pages.length - visited.length, httpErrors, consoleErrors, logo400, forbidden: [...forbidden], slow, overflow, latin: [...latin], tasksMax: Math.max(...tasksMs), tasksMedian: tasksMs.sort((a, b) => a - b)[Math.floor(tasksMs.length / 2)]};
}
const [pa, pb] = [process.argv[2] || 'before', process.argv[3] || 'after'];
const b = metrics(load(pa)), a = metrics(load(pb));
const row = (k, x, y) => `| ${k} | ${x} | ${y} |`;
console.log(['| Metric (all runs) | ' + pa + ' | ' + pb + ' |', '|---|---|---|',
  row('Page visits', b.routes, a.routes),
  row('HTTP ≥ 400 responses', b.httpErrors, a.httpErrors),
  row('Console errors', b.consoleErrors, a.consoleErrors),
  row('Pages with broken logo (image 400)', b.logo400, a.logo400),
  row('Distinct 403/404 calls by role/page', b.forbidden.length, a.forbidden.length),
  row('Pages > 3 s', b.slow.length, a.slow.length),
  row('Tasks list median / max (ms)', `${b.tasksMedian} / ${b.tasksMax}`, `${a.tasksMedian} / ${a.tasksMax}`),
  row('Pages with horizontal overflow', b.overflow, a.overflow),
  row('English-only strings in Arabic mode (distinct, excluding names/data)', b.latin.length, a.latin.length)].join('\n'));
console.log('\nAfter — remaining 403/404 calls:\n' + (a.forbidden.join('\n') || '(none)'));
console.log('\nAfter — pages > 3 s:\n' + (a.slow.join('\n') || '(none)'));
console.log('\nAfter — remaining Latin strings in Arabic mode:\n' + (a.latin.join('\n') || '(none)'));
