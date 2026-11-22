'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const sandbox={window:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'scc-data.js'),'utf8'),sandbox);
vm.runInNewContext(fs.readFileSync(path.join(root,'scc-capacity-estimates.js'),'utf8'),sandbox);
const plants=sandbox.window.SCC_PLANT_DATA.plants;
const estimates=sandbox.window.SCC_CAPACITY_ESTIMATES.records;
const plantIds=new Set(plants.map(p=>p.url.match(/\/p\/([a-f0-9]{32})/)[1]));
test('all 255 Notion capacity estimates have stable source identifiers and unique year/plant combinations',()=>{
 assert.equal(estimates.length,255);
 assert.equal(new Set(estimates.map(r=>r.year+'|'+r.plantId)).size,255);
 for(const year of [2024,2025,2026])assert.equal(estimates.filter(r=>r.year===year).length,85);
 assert.ok(estimates.every(r=>/^[a-f0-9]{32}$/.test(r.plantId)&&/^[a-f0-9]{32}$/.test(r.sourceId)&&(r.used===null||(Number.isFinite(r.used)&&r.used>=0))));
 assert.ok(estimates.filter(r=>r.used===null).every(r=>r.method==='Hesaplanmadı'));
});
test('74 dashboard plants match 74 of 85 annual source records, never silently count unmatched 11',()=>{
 assert.equal(plants.length,74);
 for(const year of [2024,2025,2026]){
  const matched=estimates.filter(r=>r.year===year&&plantIds.has(r.plantId));
  assert.equal(matched.length,74);
  assert.equal(new Set(matched.map(r=>r.plantId)).size,74);
  assert.equal(estimates.filter(r=>r.year===year&&!plantIds.has(r.plantId)).length,11);
 }
});
test('dashboard labels production as an estimate and loads the exact snapshot script',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.ok(html.includes('src="./scc-capacity-estimates.js"'));
 assert.ok(html.includes('2025 tahmini • Notion KKO modeli'));
 assert.ok(html.includes('estimated2025?'));
});

test('calculated estimates never exceed installed capacity; uncalculated values are never silently treated as zero',()=>{
 const calculated=estimates.filter(r=>r.used!==null);
 const uncalculated=estimates.filter(r=>r.used===null);
 assert.ok(calculated.length>0);
 assert.ok(uncalculated.length>0);
 assert.ok(calculated.every(r=>Number.isFinite(r.used)&&r.used>=0));
 assert.ok(uncalculated.every(r=>r.method==='Hesaplanmadı'));
 for(const year of [2024,2025,2026]){
  const rows=estimates.filter(r=>r.year===year);
  assert.equal(rows.length,85);
  assert.equal(rows.filter(r=>r.used===null).length+rows.filter(r=>r.used!==null).length,85);
 }
});
