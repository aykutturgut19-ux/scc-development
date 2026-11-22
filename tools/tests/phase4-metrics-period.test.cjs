const {test}=require('node:test');
const assert=require('node:assert/strict');
const {summarize}=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/metrics.js');
const today=new Date('2026-11-22T12:00:00Z');
test('only completed visits through today contribute to period KPI',()=>{
 const rows=[
  {extra:'Tamamlandı 2026-06-03'},
  {extra:'Planlandı 2026-06-04'},
  {extra:'Tamamlandı 2026-11-23'},
  {extra:'Tamamlandı 2026-05-30'},
  {extra:'Tamamlandı 2026-11-20'},
  {extra:'Tamamlandı tarih yok'}
 ];
 const s=summarize(rows,today);
 assert.equal(s.completed,5);
 assert.equal(s.periodVisits,2);
 assert.equal(s.future,1);
 assert.equal(s.undated,1);
 assert.deepEqual(s.monthly,[1,0,0,0,0,1,0]);
});
test('future months remain zero without implying performance decline',()=>{
 const s=summarize([{extra:'Tamamlandı 2026-07-01'}],today);
 assert.equal(s.monthly[6],0);
 assert.equal(s.periodVisits,1);
});

test('impossible calendar dates cannot inflate completed period visits',()=>{
 const s=summarize([{extra:'Tamamlandı 2026-06-31'},{extra:'Tamamlandı 2026-02-30'},{extra:'Tamamlandı 2026-11-22'}],today);
 assert.equal(s.completed,3);
 assert.equal(s.periodVisits,1);
 assert.equal(s.undated,2);
 assert.equal(s.future,0);
 assert.equal(s.monthly[5],1);
});

test('Istanbul local day controls cutoff around UTC midnight',()=>{
 const before=new Date('2026-11-21T20:59:59Z');
 const after=new Date('2026-11-21T21:00:00Z');
 const rows=[{extra:'Tamamlandı 2026-11-22'}];
 assert.equal(summarize(rows,before).periodVisits,0);
 assert.equal(summarize(rows,before).future,1);
 assert.equal(summarize(rows,after).periodVisits,1);
 assert.equal(summarize(rows,after).future,0);
});
