'use strict';
/**
 * Try the configured FreeLLMAPI gateway first, then OpenRouter when separately
 * configured. No token or provider response is exposed to the API consumer.
 * A failed primary is not evidence that the secondary is free or unlimited.
 */
async function requestCompletion({gateway, gatewayKey, openrouterKey, messages, signal, fetchImpl=fetch}) {
  const providers=[];
  if(gateway && gatewayKey) {
    const url=new URL(gateway);
    if(url.protocol!=='https:' && !['localhost','127.0.0.1','::1'].includes(url.hostname))
      throw new Error('insecure_gateway');
    providers.push({url:gateway.replace(/\/$/,'')+'/chat/completions',key:gatewayKey,model:'free-router'});
  }
  if(openrouterKey) providers.push({url:'https://openrouter.ai/api/v1/chat/completions',key:openrouterKey,model:'openrouter/free'});
  if(!providers.length) throw new Error('provider_not_configured');
  for(const provider of providers) {
    if(signal?.aborted) break;
    try {
      const response=await fetchImpl(provider.url,{
        method:'POST',signal,
        headers:{Authorization:'Bearer '+provider.key,'Content-Type':'application/json'},
        body:JSON.stringify({model:provider.model,messages,max_tokens:2500,temperature:0.3})
      });
      if(!response.ok) continue;
      const json=await response.json();
      const answer=String(json?.choices?.[0]?.message?.content||'').trim();
      if(answer) return answer;
    } catch(e) { if(signal?.aborted) break; }
  }
  throw new Error('providers_unavailable');
}
module.exports={requestCompletion};
