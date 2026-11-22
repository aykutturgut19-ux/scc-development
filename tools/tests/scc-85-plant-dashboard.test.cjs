'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const scripts=['scc-data.js','scc-capacity-estimates.js','scc-plant-reconciliation.js'];
function load(){
 const handlers={};
 const sandbox={window:{},document:{addEventListener:(event,fn)=>{handlers[event]=fn},getElementById:()=>({append(){}}),createElement:()=>({style:{},append(){}})}};
 for(const file of scripts)vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),sandbox);
 return sandbox.window;
}
test('all 85 Notion factory identities map to 255 capacity records',()=>{
 const w=load(),plants=w.SCC_PLANT_DATA.plants,est=w.SCC_CAPACITY_ESTIMATES.records;
 assert.equal(plants.length,85);
 assert.equal(w.SCC_PLANT_RECONCILIATION.added,11);
 const ids=plants.map(p=>p.url.match(/\/p\/([a-f0-9]{32})/)[1]);
 assert.equal(new Set(ids).size,85);
 for(const y of [2024,2025,2026])assert.equal(est.filter(r=>r.year===y&&ids.includes(r.plantId)).length,85);
});
test('preserve uncalculated capacities as null and distinguish historical OYAK sites',()=>{
 const plants=load().SCC_PLANT_DATA.plants;
 assert.equal(plants.filter(p=>p.name.startsWith('OYAK İskenderun Tesis')).length,2);
 assert.ok(plants.some(p=>p.name==='Küpeliler'&&p.capacity===null));
 assert.ok(plants.filter(p=>p.source==='Notion Fabrikalar').every(p=>p.mapPinVerified===false&&p.customerVerified===false));
});
test('dashboard includes supplemental plants before chart initialization and shows partial data caveat',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.ok(html.indexOf('scc-plant-reconciliation.js')>html.indexOf('scc-capacity-estimates.js'));
 assert.ok(html.indexOf('scc-plant-reconciliation.js')<html.indexOf('kpi-snapshot.js'));
 assert.ok(html.includes('capacityDataCompleteness'));
});
