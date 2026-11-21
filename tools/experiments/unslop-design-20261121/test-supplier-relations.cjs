'use strict';
// SCC supplier snapshot regression; run: node test-supplier-relations.cjs
const fs=require('node:fs');const assert=require('node:assert/strict');
const data=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'supplier-notion-snapshot.json'),'utf8'));
assert.equal(data.sourceRows,96,'expected 96 source records from the dated snapshot');
assert.equal(data.plants.length,73,'factory relation must deduplicate by stable factory ID');
assert.equal(new Set(data.plants.map(p=>p.id)).size,data.plants.length,'duplicate factory ID');
assert.equal(data.plants.reduce((n,p)=>n+p.records.length,0),data.sourceRows,'no source records may be lost');
for(const p of data.plants){
 assert.ok(p.id && p.records.length,'factory ID and provenance required');
 assert.equal(p.scc,p.suppliers.some(s=>s.toUpperCase()==='SCC'),'SCC flag must reflect supplier source');
 for(const r of p.records)assert.ok(r.url,'source record URL required');
}
assert.equal(data.plants.filter(p=>p.scc).length,12,'dated snapshot supplier count; NOT confirmed customers');
console.log('PASS: 96 rows, 73 factory IDs, 12 SCC supplier entries; provenance preserved; no customer claim');
