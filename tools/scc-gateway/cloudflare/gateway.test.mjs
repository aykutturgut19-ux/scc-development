import assert from 'node:assert/strict';
import {reserveState,retryUntil,validRequest,earliestRetry} from './quota-core.mjs';
import {runRole} from './gateway.mjs';
const t=Date.parse('2026-11-28T00:00:01Z'),key='a'.repeat(64),env={SCC_GATEWAY_ACCESS_KEY:key,SCC_FREE_GATEWAY_ENABLED:'true',SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_GROQ_FREE_CONFIRMED:'true',SCC_GROQ_API_KEY:'synthetic-groq',SCC_OPENROUTER_FREE_CONFIRMED:'true',SCC_OPENROUTER_API_KEY:'synthetic-openrouter'};
const req=(id,role='analyst',token=key,extra={})=>new Request('https://example.invalid/v1/role-order',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({id,role,...extra})});
const states=new Map(),seen=new Set();
const ledger={claim(id){if(seen.has(id))return false;seen.add(id);return true;},reserve(id,now){const r=reserveState(states.get(id),now);if(r.ok)states.set(id,r.state);return r},block(id,until){states.get(id).blockedUntil=until}};
const ok=()=>new Response(JSON.stringify({choices:[{message:{content:'{"order":["activity","coverage","capacity"]}'}}],usage:{cost:0}}));
let calls=[];
const fetcher=async(url,options)=>{calls.push(url);assert(!options.body.includes('synthetic'));assert(!options.body.includes('factory'));if(url.includes('groq.com'))return new Response('{}',{status:429,headers:{'retry-after':'1800'}});const b=JSON.parse(options.body);assert.equal(b.model,'openrouter/free');assert.deepEqual(b.provider,{max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false});assert.equal(b.usage.include,true);return ok()};
const run=(r,e=env,clock=t)=>runRole({req:r,env:e,ledger,fetcher,now:()=>clock});
let r=await run(req('1'.repeat(32),'analyst','b'.repeat(64)));assert.equal(r.status,401);assert.equal(calls.length,0);
r=await run(req('1'.repeat(32),'analyst',key,{customer:'private'}));assert.equal(r.status,400);assert.equal(calls.length,0);
r=await run(req('1'.repeat(32)),{...env,SCC_FREE_GATEWAY_ENABLED:'false'});assert.equal(r.status,503);
r=await run(req('1'.repeat(32)),{...env,SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-27'});assert.equal(r.status,503);
r=await run(req('1'.repeat(32)));assert.equal(r.status,200);let j=await r.json();assert.equal(j.provider,'openrouter/free');assert.equal(j.modelCalls,2);
r=await run(req('1'.repeat(32)));assert.equal(r.status,409);assert.equal(calls.length,2);
r=await run(req('2'.repeat(32),'agent'));assert.equal(r.status,429);assert.equal(calls.length,2);assert.equal(r.headers.get('retry-after'),'59');
r=await run(req('3'.repeat(32),'agent'),env,t+61000);assert.equal(r.status,200);j=await r.json();assert.equal(j.modelCalls,1);assert.equal(calls.length,3);
assert.equal(states.get('groq').blockedUntil,t+1800000);
let s;for(let i=0;i<20;i++){let x=reserveState(s,t+i*60000);assert(x.ok);s=x.state}
assert.equal(reserveState(s,t+20*60000).ok,false);assert.equal(reserveState(s,t+86400000).ok,true);
assert.equal(retryUntil('1200',t),t+1200000);
assert.equal(validRequest({role:'developer',id:'4'.repeat(32)}),false);
console.log('SCC_CENTRAL_GATEWAY_CONTRACT_PASS');

let refused=0;const altState=new Map();const alt={claim:()=>true,reserve(id,now){if(id==='groq')return {ok:false,retryAt:now+60000};return {ok:true}},block(id){assert.equal(id,'openrouter/free');refused++}};
const unsafe=await runRole({req:req('8'.repeat(32)),env,ledger:alt,now:()=>t,fetcher:async()=>new Response(JSON.stringify({choices:[{message:{content:'{"order":["activity","coverage","capacity"]}'}}],usage:{cost:0.01}}))});assert.notEqual(unsafe.status,200);assert.equal(refused,1);console.log('SCC_OPENROUTER_ZERO_COST_PRIVACY_CONTRACT_PASS');

const shared=new Map(),taken=new Set();let cfCalls=0,groqCalls=0;
const sharedLedger={claim(id){if(taken.has(id))return false;taken.add(id);return true},reserve(id,now){const r=reserveState(shared.get(id),now);if(r.ok)shared.set(id,r.state);return r},block(id,until){shared.get(id).blockedUntil=until}};
const cfEnv={...env,SCC_OPENROUTER_FREE_CONFIRMED:'false',SCC_CF_AI_FREE_CONFIRMED:'true',AI:{async run(model,body){cfCalls++;assert.equal(model,'@cf/ibm-granite/granite-4.0-h-micro');assert.equal(body.max_tokens,128);assert.equal(body.stream,false);assert.equal(body.response_format.type,'json_schema');assert(Array.isArray(body.messages));assert.equal(body.messages.length,2);assert(!JSON.stringify(body).includes('customer'));assert.equal(body.response_format.json_schema.properties.order.type,'string');return {response:{order:'coverage,activity,capacity'}}}}};
const primary=async(url,o)=>{groqCalls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');return ok()};
const sharedRun=(id,role='analyst',env=cfEnv,now=t)=>runRole({req:req(id,role),env,ledger:sharedLedger,now:()=>now,fetcher:primary});
let live=await sharedRun('a'.repeat(32));assert.equal((await live.json()).provider,'groq');assert.equal(groqCalls,1);assert.equal(cfCalls,0);
live=await sharedRun('b'.repeat(32),'agent');assert.equal(live.status,200);const backup=await live.json();assert.equal(backup.provider,'cloudflare/ai');assert.equal(backup.modelCalls,1);assert.equal(groqCalls,1);assert.equal(cfCalls,1);
live=await sharedRun('c'.repeat(32));assert.equal(live.status,429);assert.equal((await live.json()).modelCalls,0);assert.equal(groqCalls,1);assert.equal(cfCalls,1);
live=await sharedRun('b'.repeat(32),'agent');assert.equal(live.status,409);assert.equal(cfCalls,1);
live=await sharedRun('d'.repeat(32),'agent',{...cfEnv,SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-27'});assert.equal(live.status,503);assert.equal(cfCalls,1);
console.log('SCC_WORKERS_AI_SHARED_LEDGER_CONTRACT_PASS');

import {extractStructured} from './workers-ai-fallback.mjs';
const structured={order:['coverage','activity','capacity']};
for(const fixture of [{response:structured},{success:true,result:{response:structured}},{result:{response:structured}},{choices:[{message:{parsed:structured}}]},{choices:[{message:{content:JSON.stringify(structured)}}]},structured])assert.deepEqual(typeof extractStructured(fixture,false)==='string'?JSON.parse(extractStructured(fixture,false)):extractStructured(fixture,false),structured);
for(const fixture of [{success:false,result:{response:structured}},{choices:[{finish_reason:'content_filter',message:{content:JSON.stringify(structured)}}]},{tool_calls:[{}]},{response:null},{}])assert.equal(extractStructured(fixture,false),null);
console.log('SCC_WORKERS_AI_RESPONSE_ENVELOPE_CONTRACT_PASS');

assert.equal(earliestRetry(t+86400000,t+60000),t+60000);
assert.equal(earliestRetry(t+60000,t+86400000),t+60000);
assert.equal(retryUntil('15',t),t+15000);
assert.equal(retryUntil(null,t),t+600000);
console.log('SCC_EARLIEST_ELIGIBLE_QUOTA_RETRY_PASS');

{
 const {makeCloudflareLease}=await import('./budget-policy.mjs');
 const future=Date.parse('2026-12-01T00:00:01Z');
 const evidence={subscriptionsVerified:true,subscriptions:[],accountUsageModel:'free',coreUsageModel:'free',bridgeUsageModel:'free'};
 const env={...cfEnv,SCC_GROQ_FREE_CONFIRMED:'false',SCC_GROQ_API_KEY:undefined,SCC_FREE_BUDGET_VALID_UNTIL:'2026-11-30',SCC_CF_PLAN_LEASE:JSON.stringify(makeCloudflareLease(evidence,future))};
 const result=await sharedRun('e'.repeat(32),'analyst',env,future);
 assert.equal(result.status,200);assert.equal((await result.json()).provider,'cloudflare/ai');assert.equal(groqCalls,1);
 const stale=await sharedRun('f'.repeat(32),'analyst',env,future+48*3600000);assert.equal(stale.status,503);
 console.log('SCC_DASHBOARD_RENEWABLE_CF_ONLY_CONTRACT_PASS');
}
