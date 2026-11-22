'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/metrics.js');
function mockRes(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(b){this.body=b;return this}}}
test('only completed, valid, non-future 2026 visits contribute to period and monthly totals',async()=>{
 const old=global.fetch;
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const items=[{name:'valid',extra:'Tamamlandı 2026-06-15',url:'1'},{name:'duplicate',extra:'Tamamlandı 2026-06-15',url:'1'},{name:'pending',extra:'Bekliyor 2026-06-16',url:'2'},{name:'future',extra:'Tamamlandı 2026-12-31',url:'3'},{name:'invalid',extra:'Tamamlandı 2026-06-99',url:'4'},{name:'old',extra:'Tamamlandı 2026-05-15',url:'5'}];
 global.fetch=async(url)=>({ok:true,json:async()=>({cards:[{key:new URL(url).searchParams.get('kart'),items:new URL(url).searchParams.get('kart')==='visits'?items:[]}]})});
 try{const r=mockRes();await handler({method:'GET'},r);assert.equal(r.code,200);assert.equal(r.body.counts.visits,5);assert.equal(r.body.audit.duplicateCount,1);assert.equal(r.body.periodVisits,today<'2026-12-31'?1:2);assert.equal(r.body.monthly[0],1);assert.equal(r.body.monthly[6],today<'2026-12-31'?0:1);assert.equal(r.headers['Cache-Control'],'private, no-store');}finally{global.fetch=old}
});
test('non-GET requests are rejected without upstream fetch',async()=>{const r=mockRes();await handler({method:'POST'},r);assert.equal(r.code,405)});
