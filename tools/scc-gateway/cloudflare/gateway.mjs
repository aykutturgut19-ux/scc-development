import pool from '../router/free-pool.cjs';
import {equalToken,validRequest,retryUntil} from './quota-core.mjs';
const {createPool,routes}=pool;
export const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff',...extra}});
export function auth(req,env){
 const header=req.headers.get('authorization')||'';return header.startsWith('Bearer ')&&equalToken(header.slice(7),env.SCC_GATEWAY_ACCESS_KEY);
}
export async function parse(req){
 if(req.method!=='POST'||new URL(req.url).pathname!=='/v1/role-order'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return null;
 try{
  const reader=req.body.getReader();let n=0;const decoder=new TextDecoder();let s='';
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>256){await reader.cancel();return null;}s+=decoder.decode(value,{stream:true});}
  s+=decoder.decode();const x=JSON.parse(s);return validRequest(x)?x:null;
 }catch{return null}
}
export async function runRole({req,env,ledger,fetcher=fetch,now=Date.now}){
 if(!auth(req,env))return json({ok:false,error:'unauthorized'},401);
 const x=await parse(req);if(!x)return json({ok:false,error:'invalid_request'},400);
 // Only direct confirmed free routes. No generic model proxy, no hidden provider fallback.
 const e={SCC_PREVIEW_FREE_POOL_VALID_UNTIL:env.SCC_FREE_BUDGET_VALID_UNTIL,
 SCC_GROQ_FREE_CONFIRMED:env.SCC_GROQ_FREE_CONFIRMED,SCC_GROQ_API_KEY:env.SCC_GROQ_API_KEY,SCC_GROQ_MODEL:'openai/gpt-oss-120b'};
 if(env.SCC_OPENROUTER_FREE_CONFIRMED==='true')e.SCC_OPENROUTER_API_KEY=env.SCC_OPENROUTER_API_KEY;
 const until=e.SCC_PREVIEW_FREE_POOL_VALID_UNTIL;const date=Date.parse(until+'T00:00:00Z');if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==until)return json({ok:false,error:'free_budget_not_confirmed'},503);
 if(env.SCC_FREE_GATEWAY_ENABLED!=='true'||!/^\d{4}-\d{2}-\d{2}$/.test(e.SCC_PREVIEW_FREE_POOL_VALID_UNTIL||'')||new Date(now()).toISOString().slice(0,10)>e.SCC_PREVIEW_FREE_POOL_VALID_UNTIL||!routes(e,now()).length)return json({ok:false,error:'free_budget_not_confirmed'},503);
 if(!ledger.claim(x.id,now()))return json({ok:false,error:'duplicate_request'},409);
 const eligible=routes(e,now());let realCalls=0;let retryAt=0;
 const restricted=async(url,opts)=>{
  const route=eligible.find(r=>r.url===url);if(!route)throw Error('denied_route');
  const q=ledger.reserve(route.id,now());
  if(!q.ok){retryAt=Math.max(retryAt,q.retryAt);return json({},429,{'retry-after':String(Math.max(1,Math.ceil((q.retryAt-now())/1000)))})}
  realCalls++;
  const r=await fetcher(url,opts);
  if(r.status===429){const until=retryUntil(r.headers.get('retry-after'),now());ledger.block(route.id,until);retryAt=Math.max(retryAt,until)}
  return r;
 };
 try{
  const result=await createPool({env:e,fetcher:restricted,now})(x.role);
  if(!result)return json({ok:false,error:'free_quota_unavailable',modelCalls:realCalls},429,{'retry-after':String(Math.max(1,Math.ceil((retryAt-now())/1000)))});
  return json({ok:true,role:x.role,order:result.order,provider:result.provider,modelCalls:realCalls});
 }catch{return json({ok:false,error:'model_unavailable',modelCalls:realCalls},502)}
}
