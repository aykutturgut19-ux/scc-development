'use strict';
// PR52 historical test retained verbatim in roadmap2/pr52-control-baseline. New acceptance only.
const a=require('node:assert/strict'),p=require('./groq-worker-policy.cjs');
(async()=>{
 a.equal(p.CENTRAL_ONLY,true);
 a.throws(()=>p.authorized({SCC_DEV_GROQ_FREE_CONFIRMED:'true',GROQ_API_KEY:'gsk_synthetic'}),/central_gateway_required/);
 let calls=0;
 const v=await p.preflight({},async()=>{calls++;return {scope:'offline_fixture',modelCalls:0,data:[null,{id:'unknown'},{id:p.MODELS[1]}]};});
 a.deepEqual(v.models,['groq/'+p.MODELS[1]]);a.equal(v.dispatchAllowed,false);a.equal(v.modelCalls,0);
 a.equal(calls,1);
 await a.rejects(p.preflight({},async()=>({scope:'live',modelCalls:0,data:[]})),/offline_catalog_required/);
 console.log('CENTRAL_ONLY_PR52_ADAPTED_PASS');
})().catch(e=>{console.error(e.message);process.exitCode=1});
