'use strict';
/**
 * Prefer FreeLLMAPI, with bounded per-provider time to preserve the
 * OpenRouter fallback budget. Never include credentials in diagnostics.
 */
async function requestCompletion({gateway,gatewayKey,openrouterKey,messages,signal,fetchImpl=fetch,providerTimeoutMs=6500}) {
 const providers=[];
 if(gateway&&gatewayKey){
  const url=new URL(gateway);
  if(url.protocol!=='https:'&&!['localhost','127.0.0.1','::1'].includes(url.hostname))throw Error('insecure_gateway');
  if(url.username||url.password||url.search||url.hash)throw Error('invalid_gateway_url');
  providers.push({url:gateway.replace(/\/$/,'')+'/chat/completions',key:gatewayKey,model:'free-router'});
 }
 if(openrouterKey)providers.push({url:'https://openrouter.ai/api/v1/chat/completions',key:openrouterKey,model:'openrouter/free'});
 if(!providers.length)throw Error('provider_not_configured');
 for(const provider of providers){
  if(signal?.aborted)break;
  const controller=new AbortController();
  const abort=()=>controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(abort,providerTimeoutMs);
  try {
   const response=await fetchImpl(provider.url,{method:'POST',signal:controller.signal,
    headers:{Authorization:'Bearer '+provider.key,'Content-Type':'application/json'},
    body:JSON.stringify({model:provider.model,messages,max_tokens:2500,temperature:0.3})});
   if(!response.ok)continue;
   const json=await response.json();
   const answer=String(json?.choices?.[0]?.message?.content||'').trim();
   if(answer)return answer;
  } catch(e) {if(signal?.aborted)break;}
  finally {clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
 }
 throw Error('providers_unavailable');
}
module.exports={requestCompletion};
