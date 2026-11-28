'use strict';
const {randomBytes}=require('node:crypto');
function endpoint(env){
 try{const url=new URL(env.SCC_PREVIEW_CENTRAL_GATEWAY_URL);if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||url.pathname!=='/v1/role-order'||!/^scc-private-gateway-bridge-test\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname))return null;return url.href}catch{return null}
}
function createCentralRole({env,fetcher=fetch}){
 return async(role,token)=>{
  const url=endpoint(env);if(!url||typeof token!=='string'||token.length>8192||token.split('.').length!==3||!['analyst','agent'].includes(role))throw Error('central_role_identity_unavailable');
  const r=await fetcher(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({id:randomBytes(16).toString('hex'),role})});
  if(r.status===429)return null;
  if(!r.ok)throw Error('model_http_'+r.status);
  const x=await r.json();if(x?.ok!==true||x.role!==role||!['groq','openrouter/free'].includes(x.provider)||!Array.isArray(x.order)||x.order.length!==3||new Set(x.order).size!==3||!x.order.every(k=>['coverage','activity','capacity'].includes(k))||!Number.isInteger(x.modelCalls)||x.modelCalls<1||x.modelCalls>2)throw Error('central_role_invalid');
  return {order:x.order,provider:x.provider,transport:'central_gateway'};
 };
}
module.exports={endpoint,createCentralRole};
