'use strict';
const DEFAULT_ENDPOINT='https://openrouter.ai/api/v1/chat/completions';
function config(env=process.env){
 if(env.SCC_GATEWAY_URL){const u=new URL(env.SCC_GATEWAY_URL);if(u.username||u.password||u.hash||u.search||!(u.protocol==='https:'||(u.protocol==='http:'&&env.SCC_ALLOW_LOCAL_HTTP==='true'&&['localhost','127.0.0.1'].includes(u.hostname))))throw Error('unsafe_gateway_endpoint');return {url:u.toString(),key:env.SCC_GATEWAY_MASTER_KEY||'',model:'scc-free',provider:'litellm'};}
 const selected=env.SCC_MODEL_PROVIDER||'';
 if(selected&&!['openrouter','groq','gemini','freellmapi'].includes(selected))throw Error('unknown_model_provider');
 if(selected==='groq'||selected==='gemini'){
  const groq=selected==='groq';
  if(env[groq?'SCC_GROQ_FREE_CONFIRMED':'SCC_GEMINI_FREE_CONFIRMED']!=='true')throw Error('free_tier_not_confirmed');
  const model=env[groq?'SCC_GROQ_MODEL':'SCC_GEMINI_MODEL'];
  if(!model||! /^[a-zA-Z0-9._/-]{1,100}$/.test(model))throw Error('free_model_not_configured');
  return {url:groq?'https://api.groq.com/openai/v1/chat/completions':'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',key:groq?(env.GROQ_API_KEY||env.SCC_GROQ_API_KEY||''):(env.GEMINI_API_KEY||env.SCC_GEMINI_API_KEY||env.GOOGLE_API_KEY||''),model,provider:selected,freeConfirmed:true};
 }
 const useFree=selected==='freellmapi'||(!selected&&Boolean(env.SCC_FREELLMAPI_URL));
 if(useFree&&!env.SCC_FREELLMAPI_URL)throw Error('freellmapi_endpoint_missing');
 const base=useFree?env.SCC_FREELLMAPI_URL:DEFAULT_ENDPOINT;
 const url=new URL(base);
 if(url.protocol!=='https:' && !(env.SCC_ALLOW_LOCAL_HTTP==='true'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('unsafe_model_endpoint');
 if(url.username||url.password||url.hash||url.search)throw Error('unsafe_model_endpoint');
 return {url:url.toString(),key:useFree?(env.SCC_FREELLMAPI_KEY||''):(env.SCC_OPENROUTER_API_KEY||env.OPENROUTER_API_KEY||''),model:useFree?(env.SCC_FREELLMAPI_MODEL||'auto:reliable'):'openrouter/free',provider:useFree?'freellmapi':'openrouter',freeConfirmed:useFree?env.SCC_FREELLMAPI_FREE_CONFIRMED==='true':true};
}
async function complete({role,question,aggregates={},env=process.env,fetchImpl=fetch}){
 if(!['analyst','agent','developer','auditor'].includes(role))throw Error('invalid_role');
 if(typeof question!=='string'||!question.trim()||question.length>1200)throw Error('invalid_question');
 const cfg=config(env);if(cfg.provider==='freellmapi'&&!cfg.freeConfirmed)throw Error('free_tier_not_confirmed');if(!cfg.key)throw Error('model_not_configured');
 const attempts=cfg.provider==='openrouter'?2:1;
 for(let attempt=0;attempt<attempts;attempt++){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),cfg.provider==='openrouter'?18000:90000);
 try{
  const r=await fetchImpl(cfg.url,{method:'POST',redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},body:JSON.stringify({model:cfg.model,messages:[{role:'system',content:'SCC '+role+': answer in Turkish; use only provided non-identifying aggregates. Do not invent facts. Never request secrets or perform writes.'},{role:'user',content:JSON.stringify({question,aggregates})}],temperature:0.2,max_tokens:['litellm','openrouter'].includes(cfg.provider)?2048:500})});
  if(!r.ok)throw Error('model_http_'+r.status);
  const j=await r.json();const message=j.choices?.[0]?.message||{};const answer=typeof message.content==='string'?message.content:Array.isArray(message.content)?message.content.filter(x=>x?.type==='text').map(x=>x.text||'').join(''):'';
  if(typeof answer!=='string'||!answer.trim())throw Error('model_empty_answer_'+String(j.choices?.[0]?.finish_reason||'unknown').replace(/[^a-z_]/g,'').slice(0,24));
  return {answer:answer.trim(),provider:cfg.provider,model:cfg.model};
 }catch(e){
  const retryable=/^model_(empty_answer_|http_5[0-9]{2}$)/.test(String(e?.message))||e?.name==='AbortError';
  if(!retryable||attempt+1>=attempts)throw e;
 }finally{clearTimeout(timer)}
 }
 throw Error('model_attempts_exhausted');
}
module.exports={config,complete};
