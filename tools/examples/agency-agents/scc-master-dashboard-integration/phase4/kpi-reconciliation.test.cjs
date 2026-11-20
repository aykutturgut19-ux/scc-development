const assert=require('node:assert/strict');
const {summarize,validDate}=require('./api/metrics.js');
assert.equal(validDate('2026-02-29'),null);
assert.equal(validDate('2026-11-20 Tamamlandı'),'2026-11-20');
const rows=[[{name:'A',url:'https://app.notion.com/p/a',extra:'2026-06-01 Tamamlandı'},
{name:'duplicate',url:'https://app.notion.com/p/a',extra:'2026-06-01 Tamamlandı'},
{name:'B',url:'https://app.notion.com/p/b',extra:'2026-07-04 Planlandı'},
{name:'C',url:'https://app.notion.com/p/c',extra:'2026-05-31 Tamamlandı'},
{name:'D',url:'https://app.notion.com/p/d',extra:'2026-12-01 Tamamlandı'},
{name:'E',url:'https://app.notion.com/p/e',extra:'Tarih yok'},
{name:'F',url:'https://app.notion.com/p/f',extra:'2026-02-29 Tamamlandı'}],[],[]];
const r=summarize(rows,new Date('2026-11-20T00:00:00Z'));
assert.equal(r.counts.visits,6);
assert.equal(r.audit.duplicateCount,1);
assert.equal(r.completed,4);
assert.equal(r.periodVisits,2);
assert.equal(r.completedPeriodVisits,1);
assert.deepEqual(r.monthly,[1,1,0,0,0,0,0]);
assert.equal(r.audit.undatedVisits,2);
assert.equal(r.audit.futureVisits,1);
assert.equal(r.audit.authoritativeKpi,false);
assert.equal(r.audit.stableEventIdVerified,false);
console.log('PASS 11 checks: preview KPI date/dedup/completion guard (synthetic fixtures only)');
