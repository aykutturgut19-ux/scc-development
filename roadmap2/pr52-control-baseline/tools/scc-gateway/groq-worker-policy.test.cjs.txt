'use strict';
const assert=require('node:assert/strict');
const {MODELS,authorized,preflight}=require('./groq-worker-policy.cjs');
(async()=>{
 let calls=0;
 const env={GROQ_API_KEY:'gsk_synthetic',SCC_DEV_GROQ_FREE_CONFIRMED:'true'};
 const fake=async(url,o)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/models');assert.equal(o.redirect,'error');return new Response(JSON.stringify({data:[{id:MODELS[0]},{id:'not-allowed'}]}));};
 await assert.rejects(()=>preflight({...env,SCC_DEV_GROQ_FREE_CONFIRMED:'false'},fake),/free_plan_not_confirmed/);
 await assert.rejects(()=>preflight({...env,GROQ_API_KEY:''},fake),/groq_secret_missing_or_invalid/);
 assert.equal(calls,0);
 assert.deepEqual(await preflight(env,fake),{models:['groq/openai/gpt-oss-120b']});
 await assert.rejects(()=>preflight(env,async()=>new Response('{}',{status:401})),/groq_auth_http_401/);
 await assert.rejects(()=>preflight(env,async()=>new Response(JSON.stringify({data:[{id:'unknown'}]}))),/groq_allowed_models_unavailable/);
 console.log('SCC_GROQ_OFFLINE_POLICY_OK');
})().catch(e=>{console.error(e.message);process.exitCode=1;});
