'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const handler=require('./api/metrics.js');
test('period KPI excludes future and invalid calendar dates',async t=>{
 const original=global.fetch;t.after(()=>{global.fetch=original;});
 const visits=[
 {url:'valid',extra:'2026-06-15 Tamamlandı'},
 {url:'planned',extra:'2026-07-01 Planlandı'},
 {url:'future',extra:'2026-12-31 Planlandı'},
 {url:'invalid',extra:'2026-06-31 Tamamlandı'},
 {url:'duplicate',extra:'2026-06-15 Tamamlandı'},
 {url:'duplicate',extra:'2026-06-15 Tamamlandı'}];
 global.fetch=async u=>{const key=new URL(u).searchParams.get('kart');return {ok:true,json:async()=>({cards:[{key,items:key==='visits'?visits:[]}]})};};
 let status=200,payload,cache;
 const res={setHeader(k,v){if(k==='Cache-Control')cache=v;},status(v){status=v;return this;},json(v){payload=v;return this;}};
 await handler({method:'GET'},res);
 assert.equal(status,200);
 assert.equal(cache,'private, no-store');
 assert.equal(payload.counts.visits,5);
 assert.equal(payload.audit.duplicateCount,1);
 assert.equal(payload.periodVisits,1);
 assert.equal(payload.monthly[0],1);
 assert.equal(payload.monthly[6],0);
});
