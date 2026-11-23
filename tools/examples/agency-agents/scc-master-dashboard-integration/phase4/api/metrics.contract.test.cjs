'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const handler=require('./metrics.js');
function response(){let status=200,headers={};return {setHeader(k,v){headers[k]=v;},status(n){status=n;return this;},json(body){return {status,headers,body};}};}
async function invoke(method='GET'){return handler({method},response());}
test('API forbids writes and marks responses private',async()=>{const r=await invoke('POST');assert.equal(r.status,405);assert.equal(r.headers['Cache-Control'],'private, no-store');});
test('source failure fails closed without exposing records',async(t)=>{const old=global.fetch;t.after(()=>global.fetch=old);global.fetch=async()=>({ok:false});const r=await invoke();assert.equal(r.status,502);assert.deepEqual(r.body,{ok:false});});
test('unique source IDs, completed visits and month bins',async(t)=>{const old=global.fetch;t.after(()=>global.fetch=old);const data={visits:[{url:'visit-1',name:'A',extra:'2026-06-03 Tamamlandı'},{url:'visit-1',name:'A',extra:'2026-06-03 Tamamlandı'},{url:'visit-2',name:'B',extra:'2026-07-04 Planlandı'}],trials:[{url:'trial-1',name:'X'}],samples:[]};global.fetch=async url=>{const key=new URL(url).searchParams.get('kart');return {ok:true,json:async()=>({cards:[{key,items:data[key]}]})};};const r=await invoke();assert.equal(r.status,200);assert.equal(r.body.counts.visits,2);assert.equal(r.body.completed,1);assert.equal(r.body.periodVisits,2);assert.deepEqual(r.body.monthly,[1,1,0,0,0,0,0]);assert.equal(r.body.audit.duplicateCount,1);assert.equal(r.body.counts.trials,1);});
test('invalid upstream format fails closed',async(t)=>{const old=global.fetch;t.after(()=>global.fetch=old);global.fetch=async()=>({ok:true,json:async()=>({cards:[]})});const r=await invoke();assert.equal(r.status,502);});
