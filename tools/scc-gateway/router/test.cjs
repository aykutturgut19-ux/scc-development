'use strict';
const a=require('node:assert/strict'),{config,complete}=require('./index.cjs');
(async()=>{
 const envs=[{}, {OPENROUTER_API_KEY:'fixture'}, {SCC_MODEL_PROVIDER:'groq',SCC_GROQ_FREE_CONFIRMED:'true',GROQ_API_KEY:'fixture'}, {SCC_MODEL_PROVIDER:'gemini',GEMINI_API_KEY:'fixture'}, {SCC_FREELLMAPI_URL:'https://example.invalid/v1/chat/completions',SCC_FREELLMAPI_KEY:'fixture'}, {SCC_GATEWAY_URL:'https://example.invalid/v1/chat/completions',SCC_GATEWAY_MASTER_KEY:'fixture'}];
 let calls=0;const deny=()=>{calls++;throw Error('unexpected network')};global.fetch=deny;
 for(const env of envs){a.throws(()=>config(env),/central_gateway_required/);for(const role of ['analyst','agent','developer','auditor'])await a.rejects(()=>complete({role,question:'fixture',env,fetchImpl:deny}),/central_gateway_required/)}
 a.equal(calls,0);console.log('MR3_ROUTER_HOLD_PASS cases=30 outbound=0');
})().catch(e=>{console.error(e);process.exitCode=1});
