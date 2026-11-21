// SCC isolated dashboard regression guard — run: node --test tools/tests/dashboard-map-safety.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html'), 'utf8');
test('factory map uses complete three-part asset, not truncated SVG', () => {
  for (const n of [1,2,3]) assert.ok(html.includes('/assets/map-'+n+'.b64'));
  assert.match(html, /DecompressionStream\('gzip'\)/);
  assert.match(html, /DOMParser\(\)\.parseFromString\(raw,'image\/svg\+xml'\)/);
});
test('factory labels support keyboard and accessible names', () => {
  assert.ok(html.includes("label.setAttribute('tabindex','0')"));
  assert.ok(html.includes("label.setAttribute('aria-label'"));
  assert.ok(html.includes("e.key==='Enter'||e.key===' '"));
  assert.ok(html.includes("if(e.key==='Escape')picker.hidden=true"));
});
test('metrics use API data and do not fabricate fallback counts', () => {
  assert.ok(html.includes("fetch('/api/metrics'"));
  assert.ok(html.includes("c.visits??'—'"));
  assert.ok(html.includes("c.samples??'—'"));
  assert.ok(html.includes("c.trials??'—'"));
  assert.ok(html.includes("Veriler alınamadı. Tekrar deneyin."));
});
