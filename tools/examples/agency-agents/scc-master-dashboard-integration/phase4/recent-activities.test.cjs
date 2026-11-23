'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {recentActivities,validDate}=require('./recent-activities.cjs');
test('selects latest three activities across all three CRM streams',()=>{
 const r=recentActivities([{type:'visits',sourceId:'a',date:'2026-11-20',title:'Visit'},{type:'trials',sourceId:'b',date:'2026-11-22',title:'Trial'},{type:'samples',sourceId:'c',date:'2026-11-21',title:'Sample'},{type:'visits',sourceId:'d',date:'2026-11-19'}],'2026-11-23');
 assert.deepEqual(r.items.map(x=>x.sourceId),['b','c','a']);
});
test('deduplicates same source ID despite different title',()=>{
 const r=recentActivities([{type:'visits',sourceId:'ABC',date:'2026-11-21',title:'A'},{type:'visits',sourceId:'abc',date:'2026-11-22',title:'B'}],'2026-11-23');assert.equal(r.count,1);assert.equal(r.items[0].date,'2026-11-22');
});
test('excludes future, unknown and invalid dates',()=>{
 const r=recentActivities([{type:'visits',sourceId:'a',date:'2026-11-24'},{type:'samples',sourceId:'b',date:'2026-02-30'},{type:'trials',sourceId:'c',date:'unknown'}],'2026-11-23');assert.equal(r.count,0);
});
test('keeps same source ID distinct across activity types',()=>{const r=recentActivities([{type:'visits',sourceId:'a',date:'2026-11-22'},{type:'samples',sourceId:'a',date:'2026-11-22'}],'2026-11-23');assert.equal(r.count,2)});
test('rejects invalid cutoff and non-array input',()=>{assert.equal(recentActivities([], 'bad').ok,false);assert.equal(recentActivities(null,'2026-11-23').ok,false);assert.equal(validDate('2026-02-30'),null)});
test('does not mutate source records',()=>{const data=[{type:'visits',sourceId:'a',date:'2026-11-22'}];const original=JSON.stringify(data);recentActivities(data,'2026-11-23');assert.equal(JSON.stringify(data),original)});
