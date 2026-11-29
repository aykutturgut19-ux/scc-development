'use strict';
const a=require('node:assert/strict'),{routes,createPool}=require('./free-pool.cjs');
(async()=>{
 let calls=0;const deny=()=>{calls++;throw Error('unexpected network')};global.fetch=deny;
 const env={SCC_PREVIEW_FREE_POOL_VALID_UNTIL:'2099-12-31',SCC_FREELLMAPI_FREE_CONFIRMED:'true',SCC_FREELLMAPI_URL:'https://example.invalid/v1/chat/completions',SCC_FREELLMAPI_KEY:'fixture',SCC_FREELLMAPI_MODEL:'auto:scc-free',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'fixture',SCC_GROQ_MODEL:'openai/gpt-oss-20b',SCC_OPENROUTER_API_KEY:'fixture'};
 for(const e of [{},env]){a.deepEqual(routes(e),[]);for(const role of ['analyst','agent','developer'])await a.rejects(()=>createPool({env:e,fetcher:deny})(role),/central_gateway_required/)}
 a.equal(calls,0);console.log('MR3_POOL_HOLD_PASS cases=8 outbound=0');
})().catch(e=>{console.error(e);process.exitCode=1});
