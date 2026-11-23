// SCC isolated contract guard: run with node --test tools/tests/dashboard-contract.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4');
test('Phase4 candidate is complete enough for local inspection', () => {
  for (const name of ['index.html', 'api/crm.js', 'api/metrics.js', 'api/ai.js']) {
    assert.ok(fs.existsSync(path.join(root,name)), 'missing '+name);
    assert.ok(fs.statSync(path.join(root,name)).size > 0, 'empty '+name);
  }
});
test('Dashboard retains responsive viewport and safe text handling', () => {
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html, /name="viewport"/);
  assert.match(html, /escape|textContent|createTextNode/i);
});
test('API code does not contain truncated Vercel placeholders', () => {
  for (const name of ['api/crm.js','api/metrics.js','api/ai.js']) {
    const source=fs.readFileSync(path.join(root,name),'utf8');
    assert.doesNotMatch(source, /\[truncated\]/i, name);
  }
});
