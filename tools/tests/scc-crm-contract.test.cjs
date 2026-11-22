'use strict';
// Isolated regression contract for the production-bound CRM read-only adapter.
// Run: node --test tools/tests/scc-crm-contract.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const handler = require(path.resolve(__dirname, '../examples/agency-agents/scc-master-dashboard-integration/phase4/api/crm.js'));
function response() {
  return {code:200, headers:{}, setHeader(k,v){this.headers[k]=v;return this},
    status(n){this.code=n;return this}, json(v){this.body=v;return this}};
}
async function run(query, upstream) {
  const old=global.fetch;
  global.fetch=upstream;
  try {const res=response(); await handler({method:'GET',query},res); return res}
  finally {global.fetch=old}
}
test('invalid card rejected before upstream call',async()=>{
  let called=false;
  const r=await run({type:'customers'},async()=>{called=true});
  assert.equal(r.code,400);assert.equal(called,false);
  assert.equal(r.headers['Cache-Control'],'private, no-store');
});
test('deduplicates records and suppresses untrusted URLs',async()=>{
  const r=await run({type:'visits'},async()=>({ok:true,json:async()=>({cards:[{key:'visits',items:[
    {name:'A',extra:'B',url:'https://app.notion.com/p/abc'},
    {name:'A',extra:'B',url:'https://app.notion.com/p/abc'},
    {name:'C',extra:'D',url:'https://untrusted.example/secret'}
  ]}]})}));
  assert.equal(r.code,200);assert.equal(r.body.items.length,2);
  assert.equal(r.body.items[1].url,'');
});
test('malformed upstream data fails closed',async()=>{
  const r=await run({type:'trials'},async()=>({ok:true,json:async()=>({cards:[]})}));
  assert.equal(r.code,502);assert.deepEqual(r.body,{ok:false});
});
test('upstream failure fails closed',async()=>{
  const r=await run({type:'samples'},async()=>({ok:false}));
  assert.equal(r.code,502);
});

test('non-GET request rejected without contacting upstream',async()=>{
  let called=false;
  const old=global.fetch;
  global.fetch=async()=>{called=true;throw Error('unexpected network call')};
  try {
    const res=response();
    await handler({method:'POST',query:{type:'visits'}},res);
    assert.equal(res.code,405);
    assert.equal(called,false);
  } finally {global.fetch=old}
});
