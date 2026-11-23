'use strict';
const assert = require('node:assert/strict');
// Synthetic-only regression. No CRM data, secrets, or production writes.
const visits = Array.from({length:49}, (_,i)=>({id:`v${i}`,date:'2026-11-20',factory:`factory-${i}`,status:'Tamamlandı'}));
const trials = Array.from({length:6}, (_,i)=>({id:`t${i}`,date:i>=4?'2026-11-18':'2026-11-19',factory:`plant-${i%4}`,physical:true}));
function reconcile(visits,trials,today){
 const eligibleVisits=visits.filter(v=>v.status==='Tamamlandı'&&v.date<=today);
 const eligibleTrials=trials.filter(t=>t.physical&&t.date<=today);
 const unique=xs=>new Set(xs.map(x=>`${x.date}|${x.factory}`)).size;
 return {visitOnly:unique(eligibleVisits),physicalTrialEvents:unique(eligibleTrials),distinctPhysicalFactories:new Set(eligibleTrials.map(x=>x.factory)).size,combined:unique([...eligibleVisits,...eligibleTrials])};
}
assert.deepEqual(reconcile(visits,trials,'2026-11-23'),{visitOnly:49,physicalTrialEvents:6,distinctPhysicalFactories:4,combined:55});
assert.equal(reconcile([...visits,{...visits[0],id:'duplicate'}],trials,'2026-11-23').visitOnly,49);
assert.equal(reconcile([...visits,{id:'future',date:'2026-12-01',factory:'future',status:'Tamamlandı'}],trials,'2026-11-23').visitOnly,49);
assert.equal(reconcile([...visits,{id:'open',date:'2026-11-20',factory:'open',status:'Planlandı'}],trials,'2026-11-23').visitOnly,49);
console.log('PASS SCC KPI semantic regression: 4 assertions; synthetic fixture only');
