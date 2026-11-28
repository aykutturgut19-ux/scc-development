'use strict';
const {randomBytes}=require('node:crypto');
function endpoint(env){
 try{const url=new URL(env.SCC_PREVIEW_CENTRAL_GATEWAY_URL);if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||url.pathname!=='/v1/role-order'||!/^scc-private-gateway-bridge-test\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname))return null;return url.href}catch{return null}
}
function createCentralRole({env,fetcher=fetch}){
 return async(role,token)=>{
  const url=endpoint(env);if(!url||!['analyst','agent'].includes(role)||env.VERCEL_ENV!=='preview')throw Error('central_role_identity_unavailable');
  const fallback=env.SCC_PREVIEW_CENTRAL_ROLE_ACCESS_KEY,canFallback=typeof fallback==='string'&&/^[a-f0-9]{64}$/.test(fallback)&&Date.now()<Date.parse('2026-12-01T00:00:00Z');
  const hasOIDC=typeof token==='string'&&token.length<=8192&&token.split('.').length===3;
  if(!hasOIDC&&!canFallback)throw Error('central_role_identity_unavailable');
  const send=credential=>fetcher(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},body:JSON.stringify({id:randomBytes(16).toString('hex'),role})});
  let authMode=hasOIDC?'vercel_oidc':'scoped_preview_key',r=await send(hasOIDC?token:'scc-role-v1.'+fallback);
  const stages=['missing_token','token_size','token_format','token_decode','header','issuer','audience','subject','owner','project','environment','time_claims','expired','not_yet_valid','lifetime','jwks_http','jwks_fetch','jwks_key','signature','invalid'];
  const denied=hasOIDC&&r.status===401?r.headers.get('x-scc-oidc-stage'):null;
  const oidcStage=!hasOIDC?'missing_token':stages.includes(denied)?denied:denied===null?null:'unknown';
  if(oidcStage)console.log('SCC_PREVIEW_OIDC_DIAGNOSTIC='+oidcStage);
  // Only retry an explicit denial at the outer auth gate: no provider was called.
  if(hasOIDC&&canFallback&&r.status===401&&r.headers.get('x-scc-auth-layer')==='bridge-v4'){
   authMode='scoped_preview_key';r=await send('scc-role-v1.'+fallback);
  }
  if(r.status===429)return null;
  if(!r.ok)throw Error('model_http_'+r.status);
  const x=await r.json();if(x?.ok!==true||x.role!==role||!['groq','openrouter/free','cloudflare/ai'].includes(x.provider)||!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(k=>['coverage','activity','capacity'].includes(k))||!Number.isInteger(x.modelCalls)||x.modelCalls<1||x.modelCalls>2)throw Error('central_role_invalid');
  return {order:x.order,provider:x.provider,transport:'central_gateway',authMode};
 };
}
module.exports={endpoint,createCentralRole};
