import pool from '../router/free-pool.cjs';
import {equalToken,validRequest,retryUntil,earliestRetry} from './quota-core.mjs';
import {verifyGithub} from './github-oidc.mjs';
import {cloudflareFetch} from './safe-fetch.mjs';
import {workersAi,eligible as workersAiEligible,providerId as cfProvider} from './workers-ai-fallback.mjs';
import {legacyBudget,cloudflareBudget} from './budget-policy.mjs';
import {openRouterFreeEligible,runOpenRouterFreeRole} from './openrouter-free.mjs';
const {createPool,routes}=pool;
export const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff',...extra}});
export function auth(req,env){
 const header=req.headers.get('authorization')||'';return header.startsWith('Bearer ')&&equalToken(header.slice(7),env.SCC_GATEWAY_ACCESS_KEY);
}
export function internalAuth(req,env){return env.SCC_GITHUB_OIDC_ENABLED==='true'&&equalToken(req.headers.get('x-scc-bridge-auth'),env.SCC_BRIDGE_INTERNAL_KEY);}
export async function authorize(req,env,verify=verifyGithub){if(internalAuth(req,env))return new URL(req.url).pathname==='/v1/role-order'?'roles':'triage';if(auth(req,env))return 'roles';const header=req.headers.get('authorization')||'';return env.SCC_GITHUB_OIDC_ENABLED==='true'&&header.startsWith('Bearer ')&&await verify(header.slice(7),{jwks:env.SCC_GITHUB_JWKS_JSON})?'triage':null;}
export async function parse(req){
 if(req.method!=='POST'||!['/v1/role-order','/v1/triage'].includes(new URL(req.url).pathname)||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return null;
 try{
  const reader=req.body.getReader();let n=0;const decoder=new TextDecoder();let s='';
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>256){await reader.cancel();return null;}s+=decoder.decode(value,{stream:true});}
  s+=decoder.decode();const x=JSON.parse(s);return validRequest(x)&&((new URL(req.url).pathname==='/v1/triage')===(x.role==='triage'))?x:null;
 }catch{return null}
}
export async function runRole({req,env,ledger,fetcher=cloudflareFetch,now=Date.now,verify=verifyGithub}){
 const identity=await authorize(req,env,verify);if(!identity)return json({ok:false,error:'unauthorized'},401,{'x-scc-auth-layer':'core'});
 const x=await parse(req);if(!x)return json({ok:false,error:'invalid_request'},400);
 if((identity==='triage')!==(x.role==='triage'))return json({ok:false,error:'scope_denied'},403);
 // Candidate-only mode is intentionally isolated: no Groq, Cloudflare AI, pool or paid fallback.
 if(env.SCC_OPENROUTER_CANDIDATE_ONLY==='true'){
  if(!await openRouterFreeEligible(env,now()))return json({ok:false,error:'openrouter_free_not_accepted',provider:'openrouter/free',modelCalls:0},503);
  if(!ledger.claim(x.id,now()))return json({ok:false,error:'duplicate_request',modelCalls:0},409);
  return runOpenRouterFreeRole({input:x,env,ledger,fetcher,now});
 }
 // Only direct confirmed free routes. No generic model proxy, no hidden provider fallback.
 const e={SCC_PREVIEW_FREE_POOL_VALID_UNTIL:env.SCC_FREE_BUDGET_VALID_UNTIL,
 SCC_GROQ_FREE_CONFIRMED:env.SCC_GROQ_FREE_CONFIRMED,SCC_GROQ_API_KEY:env.SCC_GROQ_API_KEY,SCC_GROQ_MODEL:'openai/gpt-oss-120b'};
 if(env.SCC_OPENROUTER_FREE_CONFIRMED==='true')e.SCC_OPENROUTER_API_KEY=env.SCC_OPENROUTER_API_KEY;
 const oldBudget=legacyBudget(env,now()),cfAllowed=cloudflareBudget(env,now())&&workersAiEligible(env);
 if(!oldBudget){delete e.SCC_GROQ_API_KEY;delete e.SCC_OPENROUTER_API_KEY;}
 if(env.SCC_FREE_GATEWAY_ENABLED!=='true'||(!routes(e,now()).length&&!cfAllowed))return json({ok:false,error:'free_budget_not_confirmed'},503);
 if(!ledger.claim(x.id,now()))return json({ok:false,error:'duplicate_request'},409);
 const eligible=routes(e,now());let realCalls=0;let retryAt=0;let diagnostic=null;let backupReason=null;
 const fallback=async()=>{
  if(realCalls>=2||!cfAllowed)return null;
  const r=await workersAi({input:x,env,ledger,now});realCalls+=r.calls;retryAt=earliestRetry(retryAt,r.retryAt||0);backupReason=r.ok?null:r.reason;
  return r.ok?json({ok:true,role:x.role,...r.value,provider:cfProvider,modelCalls:realCalls}):null;
 };
 const limited=()=>json({ok:false,error:'free_quota_unavailable',modelCalls:realCalls,...(backupReason?{backupReason}:{})},429,{'retry-after':String(Math.max(1,Math.ceil(((retryAt||now()+60000)-now())/1000)))});
 const fail=(error='model_unavailable')=>json({ok:false,error,modelCalls:realCalls,...(diagnostic?{diagnostic}:{})},502);
 const restricted=async(url,opts)=>{
  const route=eligible.find(r=>r.url===url);if(!route)throw Error('denied_route');
  const q=ledger.reserve(route.id,now());
  if(!q.ok){retryAt=earliestRetry(retryAt,q.retryAt);return json({},429,{'retry-after':String(Math.max(1,Math.ceil((q.retryAt-now())/1000)))})}
  // OpenRouter's free account is an independent quota bucket, never a paid fallback.
  if(route.id==='openrouter/free'){
   const body=JSON.parse(opts.body);if(body.model!=='openrouter/free')throw Error('denied_paid_route');
   opts={...opts,body:JSON.stringify({...body,provider:{max_price:{prompt:0,completion:0},data_collection:'deny',zdr:true,allow_fallbacks:false},usage:{include:true}})};
  }
  realCalls++;
  let r;
  try{r=await fetcher(url,opts)}catch(err){diagnostic={provider:route.id,stage:'network',kind:err?.name==='AbortError'||err?.name==='TimeoutError'?'timeout':err?.message==='provider_redirect_denied'?'redirect_denied':'fetch_error'};throw Error('provider_network_error')}
  if(!r.ok){
   diagnostic={provider:route.id,stage:'upstream_http',status:r.status};
   try{const j=await r.clone().json();const code=j?.error?.code;const allowed=['invalid_api_key','invalid_request_error','json_validate_failed','model_not_found','model_decommissioned','model_not_available','rate_limit_exceeded','permission_denied','organization_restricted','insufficient_quota','authentication_error','invalid_value','unsupported_value'];if(allowed.includes(code))diagnostic.code=code;}catch{}
  }
  if(route.id==='openrouter/free'&&r.ok){
   // Reject and freeze the route if actual usage cost is unexpectedly nonzero or unreported.
   let cost;try{cost=(await r.clone().json())?.usage?.cost}catch{}
   if(typeof cost!=='number'||cost!==0){ledger.block(route.id,now()+86400000);diagnostic={provider:route.id,stage:'response_schema'};throw Error('free_cost_unverified')}
  }
  if(r.status===429){const until=retryUntil(r.headers.get('retry-after'),now());ledger.block(route.id,until);retryAt=earliestRetry(retryAt,until)}
  return r;
 };
 try{
  if(x.role==='triage'){
   for(const cfg of eligible){
    const body={model:cfg.model,temperature:0,max_tokens:Math.min(cfg.max,256),messages:[{role:'system',content:'Classify an anonymous failed check. Return JSON with exactly finding (dependency, implementation, configuration, unknown) and next (scoped_fixture_required, manual_review). No commands or code.'},{role:'user',content:JSON.stringify({area:x.area,priority:x.priority,regressionFailed:true})}]};
    if(cfg.id==='groq')body.response_format={type:'json_object'};
    const response=await restricted(cfg.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(response.status===429)continue;
    if(!response.ok)return fail();
    let j,v;try{j=await response.json();v=JSON.parse(j.choices?.[0]?.message?.content)}catch{diagnostic={provider:cfg.id,stage:'response_parse',finish:['stop','length','content_filter'].includes(j?.choices?.[0]?.finish_reason)?j.choices[0].finish_reason:'unknown'};return fail('model_invalid')}
    if(!v||Object.keys(v).sort().join(',')!=='finding,next'||!['dependency','implementation','configuration','unknown'].includes(v.finding)||!['scoped_fixture_required','manual_review'].includes(v.next)){diagnostic={provider:cfg.id,stage:'response_schema'};return fail('model_invalid')}
    return json({ok:true,role:'triage',finding:v.finding,next:v.next,provider:cfg.id,modelCalls:realCalls});
   }
   return await fallback()||limited();
  }
  const result=eligible.length?await createPool({env:e,fetcher:restricted,now})(x.role):null;
  if(!result)return await fallback()||limited();
  return json({ok:true,role:x.role,order:result.order,provider:result.provider,modelCalls:realCalls});
 }catch{const backup=await fallback();return backup||(retryAt>0?limited():fail())}
}
