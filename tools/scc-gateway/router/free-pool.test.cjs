'use strict';
const a=require('node:assert/strict'),{routes,createPool}=require('./free-pool.cjs');
const env={SCC_PREVIEW_FREE_POOL_VALID_UNTIL:'2026-11-30',SCC_FREELLMAPI_FREE_CONFIRMED:'true',SCC_FREELLMAPI_URL:'https://private-gateway.example/v1/chat/completions',SCC_FREELLMAPI_KEY:'fake-gateway',SCC_FREELLMAPI_MODEL:'auto:scc-free',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'fake-groq',SCC_GROQ_MODEL:'openai/gpt-oss-20b',SCC_OPENROUTER_API_KEY:'fake-router'};
const now=Date.parse('2026-11-28T00:00:00Z'),ids=e=>routes(e,now).map(x=>x.id);
const good=()=>new Response(JSON.stringify({choices:[{message:{content:'{"order":["coverage","activity","capacity"]}'}}]}));
(async()=>{
 a.deepEqual(ids(env),['freellmapi','groq','openrouter/free']);
 for(const delta of [{SCC_FREELLMAPI_FREE_CONFIRMED:'false'},{SCC_FREELLMAPI_MODEL:'auto'},{SCC_FREELLMAPI_URL:'http://private-gateway.example/v1/chat/completions'},{SCC_FREELLMAPI_URL:'https://user:pass@private-gateway.example/v1/chat/completions'},{SCC_FREELLMAPI_URL:'https://private-gateway.example/v1/chat/completions?secret=x'}])a(!ids({...env,...delta}).includes('freellmapi'));
 for(const delta of [{SCC_GROQ_FREE_CONFIRMED:'false'},{SCC_GROQ_MODEL:'unknown-paid-model'},{SCC_GROQ_API_KEY:''}])a(!ids({...env,...delta}).includes('groq'));
 for(const date of ['2026-11-27','2026-11-31','',undefined])a.deepEqual(ids({...env,SCC_PREVIEW_FREE_POOL_VALID_UNTIL:date}),['openrouter/free']);
 let clock=now,calls=[];
 const pool=createPool({env,now:()=>clock,fetcher:async(url,o)=>{
 const body=JSON.parse(o.body);calls.push({url,model:body.model});
 a.equal(o.redirect,'error');a(!o.body.includes('fake-'));a.equal(body.messages.length,2);a(body.max_tokens<=512);
 if(url.includes('private-gateway')){a.equal(o.headers.Authorization,'Bearer fake-gateway');return new Response('{}',{status:429,headers:{'Retry-After':'1200'}})}
 if(url.includes('groq.com')){a.equal(o.headers.Authorization,'Bearer fake-groq');return good()}
 throw Error('unexpected paid or router call');
 }});
 a.equal((await pool('analyst')).provider,'groq');a.equal(calls.length,2);a.equal((await pool('agent')).provider,'groq');a.equal(calls.length,3);clock+=1200001;a.equal((await pool('analyst')).provider,'groq');a.equal(calls.length,5);
 let attempts=0;const all=createPool({env,now:()=>now,fetcher:async()=>{attempts++;return new Response('{}',{status:429})}});a.equal(await all('analyst'),null);a.equal(attempts,3);a.equal(await all('agent'),null);a.equal(attempts,3);
 let auth=0;await a.rejects(()=>createPool({env:{SCC_OPENROUTER_API_KEY:'fake'},fetcher:async()=>{auth++;return new Response('{}',{status:401})}})('agent'),/model_http_401/);a.equal(auth,1);
 await a.rejects(()=>pool('developer'),/invalid_role/);
 console.log('SCC_FREE_PROVIDER_POOL_PASS');
})().catch(e=>{console.error(e.message);process.exitCode=1});
