import {retryUntil} from './quota-core.mjs';

export const OPENROUTER_PROVIDER_ID='openrouter/free';
export const OPENROUTER_API_URL='https://openrouter.ai/api/v1/chat/completions';
export const OPENROUTER_FREE_MODEL='nvidia/nemotron-3.5-super-vl:free';
export const OPENROUTER_LEASE_MS=24*60*60*1000;
const leaseKeys=['expiresAt','keyFingerprint','modelId','plan','provider','receiptHash','verifiedAt','version'];
const freeOrder=['coverage','activity','capacity'];

function validApiKey(value){
 return typeof value==='string'&&value.length>=40&&value.length<=256&&/^sk-or-v1-[A-Za-z0-9_-]+$/.test(value);
}
function zero(value){return value===0||value==='0'||value==='0.0'||value==='0.000000';}
function hex(bytes){return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');}
async function fingerprint(apiKey){
 return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(apiKey)));
}
export function validFreeModelEntry(entry){
 return !!entry&&typeof entry.id==='string'&&entry.id.endsWith(':free')&&
  zero(entry.pricing?.prompt)&&zero(entry.pricing?.completion)&&
  Array.isArray(entry.architecture?.input_modalities)&&entry.architecture.input_modalities.includes('text')&&
  Array.isArray(entry.endpoints)&&entry.endpoints.includes('/api/v1/chat/completions');
}
export async function makeOpenRouterFreeLease({apiKey,activeWorkerBindingConfirmed,keyReadback,creditsReadback,modelEntry,zeroCostReceipt},now=Date.now()){
 if(!validApiKey(apiKey)||activeWorkerBindingConfirmed!==true||
    keyReadback?.httpStatus!==200||!keyReadback.data||typeof keyReadback.data.usage!=='number'||
    creditsReadback?.httpStatus!==200||creditsReadback.data?.total_credits!==0||
    !validFreeModelEntry(modelEntry)||modelEntry.id!==OPENROUTER_FREE_MODEL||
    zeroCostReceipt?.httpStatus!==200||zeroCostReceipt.modelId!==modelEntry.id||
    zeroCostReceipt.usageCost!==0||zeroCostReceipt.promptMaxPrice!==0||
    zeroCostReceipt.completionMaxPrice!==0||zeroCostReceipt.allowFallbacks!==false||
    zeroCostReceipt.zdr!==true||zeroCostReceipt.dataCollection!=='deny'||
    !/^[a-f0-9]{64}$/.test(zeroCostReceipt.receiptHash||'')||
    !Number.isSafeInteger(now)||now<=0)return null;
 return {
  version:1,provider:'openrouter',plan:'free',modelId:modelEntry.id,
  keyFingerprint:await fingerprint(apiKey),receiptHash:zeroCostReceipt.receiptHash,
  verifiedAt:now,expiresAt:now+OPENROUTER_LEASE_MS
 };
}
export async function openRouterFreeLeaseValid(raw,apiKey,modelId=OPENROUTER_FREE_MODEL,now=Date.now()){
 try{
  if(typeof raw!=='string'||raw.length>1024||!validApiKey(apiKey))return false;
  const x=JSON.parse(raw);
  return !!x&&Object.keys(x).sort().join(',')===leaseKeys.join(',')&&
   x.version===1&&x.provider==='openrouter'&&x.plan==='free'&&x.modelId===modelId&&
   x.modelId===OPENROUTER_FREE_MODEL&&/^[a-f0-9]{64}$/.test(x.keyFingerprint)&&
   /^[a-f0-9]{64}$/.test(x.receiptHash)&&x.verifiedAt>0&&x.verifiedAt<=now&&
   x.expiresAt>now&&x.expiresAt-x.verifiedAt===OPENROUTER_LEASE_MS&&
   Number.isSafeInteger(x.verifiedAt)&&Number.isSafeInteger(x.expiresAt)&&
   x.keyFingerprint===await fingerprint(apiKey);
 }catch{return false}
}
export async function openRouterFreeEligible(env,now=Date.now()){
 return env?.SCC_FREE_GATEWAY_ENABLED==='true'&&
  env?.SCC_OPENROUTER_CANDIDATE_ONLY==='true'&&
  env?.SCC_OPENROUTER_FREE_CONFIRMED==='true'&&
  env?.SCC_OPENROUTER_FREE_MODEL===OPENROUTER_FREE_MODEL&&
  validApiKey(env?.SCC_OPENROUTER_API_KEY)&&
  await openRouterFreeLeaseValid(env?.SCC_OPENROUTER_FREE_LEASE,env.SCC_OPENROUTER_API_KEY,env.SCC_OPENROUTER_FREE_MODEL,now);
}
function result(body,status=200,headers={}){
 return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff',...headers}});
}
function parseOrder(content){
 try{
  const value=typeof content==='string'?JSON.parse(content):content;
  const order=Array.isArray(value?.order)?value.order:typeof value?.order==='string'?value.order.split(','):[];
  return Object.keys(value||{}).join(',')==='order'&&order.length===3&&new Set(order).size===3&&order.every(x=>freeOrder.includes(x))?order:null;
 }catch{return null}
}
export async function runOpenRouterFreeRole({input,env,ledger,fetcher,now=Date.now}){
 if(!await openRouterFreeEligible(env,now()))return result({ok:false,error:'openrouter_free_not_accepted',provider:OPENROUTER_PROVIDER_ID,modelCalls:0},503);
 if(!input||!['analyst','agent'].includes(input.role))return result({ok:false,error:'role_scope_denied',modelCalls:0},403);
 const t=now(),quota=ledger.reserve(OPENROUTER_PROVIDER_ID,t);
 if(!quota.ok)return result({ok:false,error:'free_quota_unavailable',modelCalls:0},429,{'retry-after':String(Math.max(1,Math.ceil(((quota.retryAt||t+60000)-t)/1000)))});
 const body={
  model:OPENROUTER_FREE_MODEL,temperature:0,max_tokens:128,stream:false,
  messages:[
   {role:'system',content:'Return only JSON with exactly one field order. Its value must be an array containing coverage, activity, capacity exactly once each. No tools, no external data, no additional fields.'},
   {role:'user',content:input.role==='analyst'?'Rank generic dashboard analysis sections.':'Rank generic dashboard follow-up sections.'}
  ],
  provider:{max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false},
  usage:{include:true}
 };
 let response;
 try{
  response=await fetcher(OPENROUTER_API_URL,{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
   headers:{Authorization:'Bearer '+env.SCC_OPENROUTER_API_KEY,'Content-Type':'application/json',Accept:'application/json'},
   body:JSON.stringify(body)
  });
 }catch(error){
  return result({ok:false,error:error?.message==='provider_redirect_denied'?'provider_redirect_denied':'provider_unavailable',provider:OPENROUTER_PROVIDER_ID,modelCalls:1},502);
 }
 if(response.status===429){
  const until=retryUntil(response.headers.get('retry-after'),t);
  ledger.block(OPENROUTER_PROVIDER_ID,until);
  return result({ok:false,error:'free_quota_unavailable',provider:OPENROUTER_PROVIDER_ID,modelCalls:1},429,{'retry-after':String(Math.max(1,Math.ceil((until-t)/1000)))});
 }
 if(!response.ok)return result({ok:false,error:'provider_http_'+response.status,provider:OPENROUTER_PROVIDER_ID,modelCalls:1},502);
 let payload;
 try{payload=await response.json()}catch{return result({ok:false,error:'invalid_provider_response',provider:OPENROUTER_PROVIDER_ID,modelCalls:1},502)}
 if(typeof payload?.usage?.cost!=='number'||payload.usage.cost!==0){
  ledger.block(OPENROUTER_PROVIDER_ID,t+24*60*60*1000);
  return result({ok:false,error:'zero_cost_usage_unverified',provider:OPENROUTER_PROVIDER_ID,modelCalls:1},502);
 }
 const order=parseOrder(payload.choices?.[0]?.message?.content);
 if(!order)return result({ok:false,error:'invalid_provider_response',provider:OPENROUTER_PROVIDER_ID,modelCalls:1},502);
 return result({ok:true,role:input.role,order,provider:OPENROUTER_PROVIDER_ID,model:OPENROUTER_FREE_MODEL,usageCost:0,modelCalls:1});
}
