import assert from 'node:assert/strict';
import {runRole} from './gateway.mjs';
import {
 OPENROUTER_API_URL,OPENROUTER_FREE_MODEL,OPENROUTER_PROVIDER_ID,OPENROUTER_LEASE_MS,
 validFreeModelEntry,makeOpenRouterFreeLease,openRouterFreeLeaseValid,openRouterFreeEligible,runOpenRouterFreeRole
} from './openrouter-free.mjs';

const now=Date.parse('2026-12-21T13:00:00Z');
const apiKey='sk-or-v1-'+('a'.repeat(64));
const modelEntry={
 id:OPENROUTER_FREE_MODEL,pricing:{prompt:'0',completion:'0'},
 architecture:{input_modalities:['text']},endpoints:['/api/v1/chat/completions']
};
const keyReadback={httpStatus:200,data:{usage:0,limit_remaining:0}};
const creditsReadback={httpStatus:200,data:{total_credits:0,total_usage:0}};
const receipt={httpStatus:200,modelId:OPENROUTER_FREE_MODEL,usageCost:0,promptMaxPrice:0,completionMaxPrice:0,allowFallbacks:false,zdr:true,dataCollection:'deny',receiptHash:'b'.repeat(64)};
assert.equal(validFreeModelEntry(modelEntry),true);
assert.equal(await openRouterFreeLeaseValid(JSON.stringify({version:1,provider:'openrouter',plan:'free',modelId:OPENROUTER_FREE_MODEL,keyFingerprint:'a'.repeat(64),receiptHash:'b'.repeat(64),verifiedAt:now,expiresAt:now+OPENROUTER_LEASE_MS}), 'sk-or-v1-'+('A'.repeat(64)), OPENROUTER_FREE_MODEL, now), false);
assert.equal(validFreeModelEntry({...modelEntry,pricing:{prompt:'0.01',completion:'0'}}),false);
assert.equal(validFreeModelEntry({...modelEntry,id:'nvidia/model'}),false);
assert.equal(await makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed:false,keyReadback,creditsReadback,modelEntry,zeroCostReceipt:receipt},now),null);
assert.equal(await makeOpenRouterFreeLease({apiKey:'sk-or-v1-'+('A'.repeat(64)),activeWorkerBindingConfirmed:true,keyReadback,creditsReadback,modelEntry,zeroCostReceipt:receipt},now),null);
assert.equal(await makeOpenRouterFreeLease({apiKey:'sk-or-v1-'+('a'.repeat(63)),activeWorkerBindingConfirmed:true,keyReadback,creditsReadback,modelEntry,zeroCostReceipt:receipt},now),null);
assert.equal(await makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed:true,keyReadback:{httpStatus:401},creditsReadback,modelEntry,zeroCostReceipt:receipt},now),null);
assert.equal(await makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed:true,keyReadback,creditsReadback:{httpStatus:200,data:{total_credits:10}},modelEntry,zeroCostReceipt:receipt},now),null);
assert.equal(await makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed:true,keyReadback,creditsReadback,modelEntry,zeroCostReceipt:{...receipt,usageCost:0.01}},now),null);
const lease=await makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed:true,keyReadback,creditsReadback,modelEntry,zeroCostReceipt:receipt},now);
assert(lease);
assert.equal(await openRouterFreeLeaseValid(JSON.stringify(lease),apiKey,OPENROUTER_FREE_MODEL,now),true);
assert.equal(await openRouterFreeLeaseValid(JSON.stringify(lease),apiKey+'x',OPENROUTER_FREE_MODEL,now),false);
assert.equal(await openRouterFreeLeaseValid(JSON.stringify(lease),apiKey,OPENROUTER_FREE_MODEL,now+OPENROUTER_LEASE_MS),false);
const baseEnv={
 SCC_FREE_GATEWAY_ENABLED:'true',SCC_OPENROUTER_CANDIDATE_ONLY:'true',
 SCC_OPENROUTER_FREE_CONFIRMED:'true',SCC_OPENROUTER_FREE_MODEL:OPENROUTER_FREE_MODEL,
 SCC_OPENROUTER_API_KEY:apiKey,SCC_OPENROUTER_FREE_LEASE:JSON.stringify(lease)
};
assert.equal(await openRouterFreeEligible(baseEnv,now),true);
let fetchCalls=0,reserves=0,blocks=[];
const ledger={
 reserve(id,t){reserves++;assert.equal(id,OPENROUTER_PROVIDER_ID);return {ok:true}},
 block(id,until){blocks.push({id,until})}
};
const fetcher=async(url,options)=>{
 fetchCalls++;assert.equal(url,OPENROUTER_API_URL);assert.equal(options.method,'POST');assert.equal(options.redirect,'error');
 const body=JSON.parse(options.body);
 assert.equal(body.model,OPENROUTER_FREE_MODEL);
 assert.deepEqual(body.provider,{max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false});
 assert.equal(body.usage.include,true);
 assert.equal(body.stream,false);
 assert.equal(options.headers.Authorization,'Bearer '+apiKey);
 return new Response(JSON.stringify({choices:[{message:{content:'{"order":["activity","coverage","capacity"]}'}}],usage:{cost:0}}),{status:200,headers:{'content-type':'application/json'}});
};
let out=await runOpenRouterFreeRole({input:{id:'1'.repeat(32),role:'analyst'},env:{...baseEnv,SCC_OPENROUTER_FREE_CONFIRMED:'false'},ledger,fetcher,now:()=>now});
assert.equal(out.status,503);assert.equal(fetchCalls,0);assert.equal(reserves,0);
out=await runOpenRouterFreeRole({input:{id:'1'.repeat(32),role:'analyst'},env:baseEnv,ledger,fetcher,now:()=>now});
assert.equal(out.status,200);assert.equal(fetchCalls,1);assert.equal(reserves,1);
let data=await out.json();assert.equal(data.usageCost,0);assert.deepEqual(data.order,['activity','coverage','capacity']);
out=await runOpenRouterFreeRole({input:{id:'2'.repeat(32),role:'cement_sales'},env:baseEnv,ledger,fetcher,now:()=>now});
assert.equal(out.status,403);assert.equal(fetchCalls,1);
const nonzero=async()=>new Response(JSON.stringify({choices:[{message:{content:'{"order":["activity","coverage","capacity"]}'}}],usage:{cost:0.001}}),{status:200});
out=await runOpenRouterFreeRole({input:{id:'3'.repeat(32),role:'agent'},env:baseEnv,ledger,fetcher:nonzero,now:()=>now});
assert.equal(out.status,502);assert.equal((await out.json()).error,'zero_cost_usage_unverified');assert.equal(blocks.length,1);
const missingCost=async()=>new Response(JSON.stringify({choices:[{message:{content:'{"order":["activity","coverage","capacity"]}'}}],usage:{}}),{status:200});
out=await runOpenRouterFreeRole({input:{id:'4'.repeat(32),role:'agent'},env:baseEnv,ledger,fetcher:missingCost,now:()=>now});
assert.equal(out.status,502);assert.equal(blocks.length,2);
const quotaLedger={reserve(){return {ok:false,retryAt:now+60000}},block(){throw Error('unexpected')}};
fetchCalls=0;
out=await runOpenRouterFreeRole({input:{role:'analyst'},env:baseEnv,ledger:quotaLedger,fetcher,now:()=>now});
assert.equal(out.status,429);assert.equal(fetchCalls,0);
assert.equal(OPENROUTER_LEASE_MS,86400000);

// Exercise the actual gateway branch: closed gates must stop before claims, quota or network.
const bridgeProof='c'.repeat(64);
const mkReq=(id='5'.repeat(32))=>new Request('https://private-gateway.invalid/v1/role-order',{
 method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':bridgeProof},
 body:JSON.stringify({id,role:'analyst'})
});
let claims=0,gatewayFetches=0;
const gatewayLedger={
 claim(){claims++;return true},
 reserve(id){assert.equal(id,OPENROUTER_PROVIDER_ID);return {ok:true}},
 block(){throw Error('unexpected quota block')}
};
const closedEnv={SCC_GITHUB_OIDC_ENABLED:'true',SCC_BRIDGE_INTERNAL_KEY:bridgeProof,SCC_OPENROUTER_CANDIDATE_ONLY:'true',SCC_FREE_GATEWAY_ENABLED:'false'};
out=await runRole({req:mkReq(),env:closedEnv,ledger:gatewayLedger,fetcher:async()=>{gatewayFetches++;throw Error('must_not_fetch')},now:()=>now});
assert.equal(out.status,503);assert.equal((await out.json()).modelCalls,0);
assert.equal(claims,0);assert.equal(gatewayFetches,0);

const readyEnv={...baseEnv,SCC_GITHUB_OIDC_ENABLED:'true',SCC_BRIDGE_INTERNAL_KEY:bridgeProof};
const fetchCallsBeforeGateway=fetchCalls;
out=await runRole({req:mkReq('6'.repeat(32)),env:readyEnv,ledger:gatewayLedger,fetcher,now:()=>now});
assert.equal(out.status,200);assert.equal((await out.json()).provider,OPENROUTER_PROVIDER_ID);
assert.equal(gatewayFetches,0);assert.equal(fetchCalls,fetchCallsBeforeGateway+1); // exactly one OpenRouter request; no fallback
console.log('SCC_OPENROUTER_FREE_ADAPTER_CONTRACT_PASS');
