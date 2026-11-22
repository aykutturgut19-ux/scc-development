'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../examples/agency-agents/scc-master-dashboard-integration/phase4');
const workspace=fs.readFileSync(path.join(root,'workspace.html'),'utf8');
const base=fs.readFileSync(path.join(root,'scc-data.js'),'utf8');
const source=JSON.parse(base.split('window.SCC_PLANT_DATA=')[1].replace(/;\s*$/,''));
const start=workspace.indexOf('const plants=[')+13,end=workspace.indexOf('];',start)+1;
const plants=JSON.parse(workspace.slice(start,end));
test('original 74 pins remain in same order and coordinates',()=>{
 assert.equal(plants.length,85);
 const old=plants.slice(0,74);
 assert.deepEqual(old.map(p=>p.name),source.plants.map(p=>p.name));
 assert.ok(old.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('all eleven new pins have unique Notion IDs, safe positions and approximate-location disclosures',()=>{
 const added=plants.slice(74);
 assert.equal(added.length,11);
 assert.equal(new Set(added.map(p=>p.notionId)).size,11);
 assert.ok(added.every(p=>p.mapNew===true&&p.locationPrecision==='city-approximate'&&p.customer===false));
 assert.ok(added.every(p=>p.x>=0&&p.x<=1177&&p.y>=80&&p.y<=564));
 assert.ok(workspace.includes('sccMapSafeLegend'));
});
test('map background, geometry and original SVG hit regions are preserved',()=>{
 assert.ok(workspace.includes('id="capacityRegionHit"'));
 assert.ok(workspace.includes('viewBox="0 80 1177 484"'));
 assert.ok(workspace.includes("b.className='pin'+(p.mapNew?"));
});

// Frozen fingerprint of the original 74 map labels, cities and pixel coordinates,
// calculated from the parent map before the eleven additions (2026-11-22).
// This catches accidental map displacement even if counts and labels still pass.
test('original 74 map pins are pixel-for-pixel position stable',()=>{
 const signature=JSON.stringify(plants.slice(0,74).map(p=>[p.name,p.city,p.x,p.y]));
 let hash=2166136261;
 for(let i=0;i<signature.length;i++){hash^=signature.charCodeAt(i);hash=Math.imul(hash,16777619)}
 assert.equal((hash>>>0).toString(16),'51899c57');
});
