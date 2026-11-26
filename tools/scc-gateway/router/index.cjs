'use strict';
const DEFAULT_ENDPOINT='https://openrouter.ai/api/v1/chat/completions';
function config(env=process.env){
 if(env.SCC_GATEWAY_URL){const u=new URL(env.SCC_GATEWAY_URL);if(u.username||u.password||u.hash||u.search||!(u.protocol==='https:'||(u.protocol==='http:'&&env.SCC_ALLOW_LOCAL_HTTP==='true'&&['localhost','127.0.0.1'].includes(u.hostname))))throw Error('unsafe_gateway_endpoint');return {url:u.toString(),key:env.SCC_GATEWAY_MASTER_KEY||'',model:'scc-free',provider:'litellm'};}
 const base=env.SCC_FREELLMAPI_URL||DEFAULT_ENDPOINT;
 const url=new URL(base);
 if(url.protocol!=='https:' && !(env.SCC_ALLOW_LOCAL_HTTP==='true'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('unsafe_model_endpoint');
 if(url.username||url.password||url.hash)throw Error('unsafe_model_endpoint');
 const isFree=Boolean(env.SCC_FREELLMAPI_URL);return {url:url.toString(),key:isFree?(env.SCC_FREELLMAPI_KEY||''):(env.OPENROUTER_API_KEY||''),model:env.SCC_FREELLMAPI_MODEL||(isFree?'auto:reliable':'openrouter/free'),provider:isFree?'freellmapi':'openrouter'};
}
async function complete({role,question,aggregates={},env=process.env,fetchImpl=fetch}){
 if(!['analyst','agent','developer','auditor'].includes(role))throw Error('invalid_role');
 if(typeof question!=='string'||!question.trim()||question.length>1200)throw Error('invalid_question');
 const cfg=config(env);if(!cfg.key)throw Error('model_not_configured');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),90000);
 try{
  const r=await fetchImpl(cfg.url,{method:'POST',signal:controller.signal,headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},body:JSON.stringify({model:cfg.model,messages:[{role:'system',content:'SCC '+role+': answer in Turkish; use only provided non-identifying aggregates. Do not invent facts. Never request secrets or perform writes.'},{role:'user',content:JSON.stringify({question,aggregates})}],temperature:0.2,max_tokens:cfg.provider==='litellm'?2048:500})});
  if(!r.ok)throw Error('model_http_'+r.status);
  const j=await r.json();const message=j.choices?.[0]?.message||{};const answer=typeof message.content==='string'?message.content:Array.isArray(message.content)?message.content.filter(x=>x?.type==='text').map(x=>x.text||'').join(''):'';
  if(typeof answer!=='string'||!answer.trim())throw Error('model_empty_answer_'+String(j.choices?.[0]?.finish_reason||'unknown').replace(/[^a-z_]/g,'').slice(0,24));
  return {answer:answer.trim(),provider:cfg.provider,model:cfg.model};
 }finally{clearTimeout(timer)}
}
module.exports={config,complete};
