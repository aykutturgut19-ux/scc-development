'use strict';
// Regression against the actual SCC Phase 4 product, not synthetic fixture HTML.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=__dirname;
const product=path.resolve(root,'../examples/agency-agents/scc-master-dashboard-integration/phase4/index.html');
const html=fs.readFileSync(product,'utf8');
test('real SCC product has Turkish document semantics and mobile viewport',()=>{
 assert.match(html,/<html\b[^>]*lang=["']tr["']/i);
 assert.match(html,/<meta\b[^>]*name=["']viewport["']/i);
 assert.match(html,/<main\b/i);
 assert.match(html,/<h1\b/i);
});
test('real SCC product passes Impeccable semantic audit',()=>{
 const r=spawnSync(process.execPath,[path.join(root,'impeccable/audit.cjs'),product],{encoding:'utf8',timeout:10000});
 assert.equal(r.status,0,r.stdout+' '+r.stderr);
});
test('real SCC product preserves its map and dashboard',()=>{
 assert.match(html,/mapvisual/);
 assert.match(html,/factorylist/);
 assert.match(html,/class=["'][^"']*grid/);
});
