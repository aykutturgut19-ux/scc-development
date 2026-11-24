'use strict';
// SCC metrics endpoint contract regression; synthetic records only.
// Run: node --test tests/metrics-contract.test.cjs (from phase4 directory).
const test = require('node:test');
const assert = require('node:assert/strict');
const endpoint = require('../api/metrics.js');

async function invoke(method, cards, failed=false) {
  const original = global.fetch;
  global.fetch = async (url) => {
    if (failed) return {ok:false,status:503};
    const key = new URL(url).searchParams.get('kart');
    return {ok:true,json:async()=>({cards:[{key,items:cards[key]||[]}]})};
  };
  const res = {
    headers:{}, statusCode:200, body:null,
    setHeader(k,v){this.headers[k]=v;return this;},
    status(n){this.statusCode=n;return this;},
    json(v){this.body=v;return this;}
  };
  try {await endpoint({method},res);return res;}
  finally {global.fetch=original;}
}
test('GET deduplicates by stable URL and preserves monthly distribution', async()=>{
  const a={url:'https://example.invalid/visit/1',name:'A',extra:'Tamamlandı 2026-06-02'};
  const r=await invoke('GET',{visits:[a,a,{url:'https://example.invalid/visit/2',name:'B',extra:'Tamamlandı 2026-07-03'}],trials:[],samples:[]});
  assert.equal(r.statusCode,200);
  assert.deepEqual(r.body.counts,{visits:2,trials:0,samples:0});
  assert.equal(r.body.completed,2);
  assert.equal(r.body.periodVisits,2);
  assert.deepEqual(r.body.monthly,[1,1,0,0,0,0,0]);
  assert.equal(r.body.audit.duplicateCount,1);
  assert.equal(r.headers['Cache-Control'],'private, no-store');
});
test('rejects non-GET without reading source',async()=>{
  const r=await invoke('POST',{});
  assert.equal(r.statusCode,405);
  assert.equal(r.body.ok,false);
});
test('source outage fails closed instead of inventing KPIs',async()=>{
  const r=await invoke('GET',{},true);
  assert.equal(r.statusCode,502);
  assert.deepEqual(r.body,{ok:false});
});
