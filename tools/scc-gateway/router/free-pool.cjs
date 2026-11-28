'use strict';
// Anonymous role-order requests only. Never pass customer data or arbitrary prompts.
// Extra providers require a dated, explicitly verified free account/profile.
const nonempty=x=>typeof x==='string'&&x.trim().length>0;
const validUntil=(s,now)=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s&&s>=new Date(now).toISOString().slice(0,10);
function gatewayUrl(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search&&u.pathname==='/v1/chat/completions'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname)?u.href:null}catch{return null}}
function routes(env,now=Date.now()){
 const result=[];
 const extra=validUntil(env.SCC_PREVIEW_FREE_POOL_VALID_UNTIL,now);
 // The private gateway's scc-free profile must be verified free-only and permitted for this use.
 const url=gatewayUrl(env.SCC_FREELLMAPI_URL);
 if(extra&&env.SCC_FREELLMAPI_FREE_CONFIRMED==='true'&&env.SCC_FREELLMAPI_MODEL==='auto:scc-free'&&url&&nonempty(env.SCC_FREELLMAPI_KEY))result.push({id:'freellmapi',url,key:env.SCC_FREELLMAPI_KEY,model:'auto:scc-free',max:256});
 if(extra&&env.SCC_GROQ_FREE_CONFIRMED==='true'&&nonempty(env.SCC_GROQ_API_KEY)&&['openai/gpt-oss-20b','openai/gpt-oss-120b','llama-3.1-8b-instant'].includes(env.SCC_GROQ_MODEL))result.push({id:'groq',url:'https://api.groq.com/openai/v1/chat/completions',key:env.SCC_GROQ_API_KEY,model:env.SCC_GROQ_MODEL,max:512});
 if(nonempty(env.SCC_OPENROUTER_API_KEY))result.push({id:'openrouter/free',url:'https://openrouter.ai/api/v1/chat/completions',key:env.SCC_OPENROUTER_API_KEY,model:'openrouter/free',max:128});
 return result;
}
function cooldown(response,now){const retry=response.headers?.get?.('retry-after');const ms=retry&&/^\d+$/.test(retry)?Number(retry)*1000:retry?Date.parse(retry)-now:0;return now+Math.max(600000,Number.isFinite(ms)?ms:0)}
function createPool({env=process.env,fetcher=fetch,now=Date.now}={}){
 const blocked=new Map();
 return async(role)=>{
  if(!['analyst','agent'].includes(role))throw Error('invalid_role');
  const list=routes(env,now());if(!list.length)throw Error('model_not_configured');
  let quota=false,last=null;
  for(const r of list){
   if((blocked.get(r.id)||0)>now()){quota=true;continue}
   try{
    const body={model:r.model,temperature:0,max_tokens:r.max,messages:[{role:'system',content:'Return only JSON with order, a permutation of coverage, activity, capacity. Do not include any other fields.'},{role:'user',content:role==='analyst'?'For an anonymous business dashboard, rank generic data-quality, activity and capacity analysis sections.':'For an anonymous business dashboard, rank generic data-quality, activity and capacity follow-up sections.'}]};
    if(r.id==='groq')body.response_format={type:'json_object'};
    const response=await fetcher(r.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+r.key,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(response.status===429){blocked.set(r.id,cooldown(response,now()));quota=true;continue}
    if(!response.ok){last=Error('model_http_'+response.status);continue}
    const j=await response.json(),raw=j.choices?.[0]?.message?.content;let x;
    try{x=JSON.parse(raw)}catch{last=Error('model_invalid');continue}
    if(!x||Object.keys(x).length!==1||!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(k=>['coverage','activity','capacity'].includes(k))){last=Error('model_invalid');continue}
    return {order:x.order,provider:r.id};
   }catch{last=Error('model_unavailable')}
  }
  if(quota)return null; // honest local analysis if at least one exhausted route, no paid fallback
  throw last||Error('model_unavailable');
 };
}
module.exports={routes,createPool};
