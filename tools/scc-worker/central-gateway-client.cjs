'use strict';
const {randomBytes}=require('node:crypto');
function config(env){
 if(env.SCC_CENTRAL_GATEWAY_ENABLED!=='true')return null;
 try{
  const url=new URL(env.SCC_CENTRAL_GATEWAY_URL),token=env.SCC_CENTRAL_GATEWAY_OIDC_TOKEN;
  if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||url.pathname!=='/v1/triage'||!/^scc-private-gateway-bridge-test\.[a-z0-9-]+\.workers\.dev$/.test(url.hostname)||typeof token!=='string'||token.length>8192||token.split('.').length!==3)throw Error('invalid_central_gateway_config');
  return {url:url.href,token};
 }catch{throw Error('invalid_central_gateway_config')}
}
// Only validated quota metadata from the authenticated, pinned gateway is retained.
async function quotaMetadata(r){
 if(r.status!==429)return {modelCalls:null};
 const raw=r.headers?.get?.('retry-after');
 const retryAfter=typeof raw==='string'&&/^[1-9][0-9]{0,6}$/.test(raw)&&Number(raw)<=7776000?Number(raw):null;
 let modelCalls=null;
 try{
  if(!/^application\/json(?:;|$)/i.test(r.headers.get('content-type')||''))return {modelCalls,retryAfter};
  const reader=r.body?.getReader();if(!reader)return {modelCalls,retryAfter};
  let size=0,s='';const d=new TextDecoder();
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return {modelCalls,retryAfter}}s+=d.decode(value,{stream:true})}
  const x=JSON.parse(s+d.decode());
  if(x?.ok===false&&x.error==='free_quota_unavailable'&&Number.isInteger(x.modelCalls)&&x.modelCalls>=0&&x.modelCalls<=2)modelCalls=x.modelCalls;
 }catch{}
 return {modelCalls,retryAfter};
}
const MODEL_DISPATCH_APPROVED=false; // MR3 candidate remains closed regardless of environment flags.
async function request(e,env,fetcher=fetch){
 if(!MODEL_DISPATCH_APPROVED)throw Error('free_account_unverified');
 const cfg=config(env);if(!cfg)throw Error('central_gateway_disabled');
 if(!['workers','security','crm','dashboard'].includes(e.area)||![75,80,85,90,95,100].includes(e.priority))throw Error('invalid_triage_envelope');
 const r=await fetcher(cfg.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+cfg.token,'Content-Type':'application/json'},body:JSON.stringify({id:randomBytes(16).toString('hex'),role:'triage',area:e.area,priority:e.priority})});
 if(!r.ok){const layer=r.headers?.get?.('x-scc-auth-layer');return {state:'provider_blocked',status:r.status,...await quotaMetadata(r),transport:'central_gateway',...(['core-rpc','ledger-rpc','core','core-entry','bridge-v4'].includes(layer)?{layer}:{})};}
 const x=await r.json();
 if(x?.ok!==true||x.role!=='triage'||!['groq','openrouter/free','cloudflare/ai'].includes(x.provider)||!['dependency','implementation','configuration','unknown'].includes(x.finding)||!['scoped_fixture_required','manual_review'].includes(x.next)||!Number.isInteger(x.modelCalls)||x.modelCalls<1||x.modelCalls>2)throw Error('invalid_central_gateway_response');
 return {state:'triaged',modelCalls:x.modelCalls,provider:x.provider,transport:'central_gateway',finding:x.finding,next:x.next};
}
module.exports={config,request};
