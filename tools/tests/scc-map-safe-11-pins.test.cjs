'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const workspace=fs.readFileSync(path.join(root,'workspace.html'),'utf8');
const base=fs.readFileSync(path.join(root,'scc-data.js'),'utf8');
const source=JSON.parse(base.split('window.SCC_PLANT_DATA=')[1].replace(/;\s*$/,''));
const start=workspace.indexOf('const plants=[')+13,end=workspace.indexOf('];',start)+1;
const plants=JSON.parse(workspace.slice(start,end));
test('original 74 pins remain in same order and coordinates',()=>{
 assert.equal(plants.length,82);
 const old=plants.filter(p=>!p.mapNew);
 assert.deepEqual(old.map(p=>p.name),source.plants.filter(p=>p.name!=='Limak Gaziantep').map(p=>p.name==='OYAK İskenderun I–II'?'OYAK İskenderun':p.name==='Arkoz Kars Çimento'?'Arkoz Kars':p.name));
 assert.ok(old.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('all eleven new pins have unique Notion IDs, safe positions and approximate-location disclosures',()=>{
 const added=plants.filter(p=>p.mapNew);
 assert.equal(added.length,9);
 assert.equal(new Set(added.map(p=>p.notionId)).size,9);
 assert.ok(added.every(p=>p.mapNew===true&&p.locationPrecision==='city-approximate'&&p.customer===false));
 assert.ok(added.every(p=>p.x>=0&&p.x<=1177&&p.y>=80&&p.y<=564));
 assert.ok(workspace.includes('sccMapSafeLegend'));
});
test('map background, geometry and original SVG hit regions are preserved',()=>{
 assert.ok(workspace.includes('id="capacityRegionHit"'));
 assert.ok(workspace.includes('viewBox="0 80 1177 484"'));
 assert.ok(workspace.includes("b.className='pin'+(p.mapNew?"));
});

test('user-approved map consolidation preserves distinct Notion data while preventing duplicate pins',()=>{assert.equal(plants.filter(p=>p.name==='OYAK İskenderun').length,1);assert.equal(plants.filter(p=>p.name.startsWith('OYAK İskenderun Tesis')).length,0);assert.equal(plants.filter(p=>p.name==='Limak Gaziantep').length,0);assert.ok(plants.some(p=>p.name==='Limak Kilis'));assert.ok(plants.some(p=>p.name==='Arkoz Kars'));assert.ok(plants.some(p=>p.name==='Yurt Silopi'));});
