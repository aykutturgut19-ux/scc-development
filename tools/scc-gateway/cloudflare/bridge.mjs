import {json,parse} from './gateway.mjs';
import {nativePath,readNative} from './native-fixtures.mjs';
import {verifyGithub,nativeIdentity,verifyTaskReadiness} from './github-oidc.mjs';
import {inspectVercel} from './vercel-oidc.mjs';
import {validToken} from './quota-core.mjs';
export default {async fetch(req,env){
 const h=req.headers.get('authorization')||'',path=new URL(req.url).pathname;
 if(path==='/v1/task/provider-readiness'){
  if(env.SCC_TASK_READINESS_ENABLED!=='true'||!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'task_readiness_held'},503);
  if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!h.startsWith('Bearer '))return json({ok:false,error:'unauthorized'},401);
  try{
   const reader=req.body?.getReader();if(!reader)return json({ok:false,error:'invalid_scope'},400);
   let size=0,raw='';const d=new TextDecoder();
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2048){await reader.cancel();return json({ok:false,error:'invalid_scope'},400)}raw+=d.decode(value,{stream:true})}raw+=d.decode();
   const identity=await verifyTaskReadiness(h.slice(7),JSON.parse(raw),env.SCC_TASK_READINESS_SCOPE_JSON,{jwks:env.SCC_GITHUB_JWKS_JSON});
   if(!identity)return json({ok:false,error:'task_scope_denied'},403);
   const r=await env.PRIVATE_GATEWAY.providerReadiness(env.SCC_BRIDGE_INTERNAL_KEY);
   if(r?.status!==200||r.body?.authority!=='single-free-account-pool-v1'||r.body?.dispatchAllowed!==false||r.body?.modelCalls!==0||r.body?.authorityWrites!==0)return json({ok:false,error:'gateway_unavailable'},503);
   return json({scope:identity.scope,scopeDigest:identity.scopeDigest,readiness:r.body,dispatchAllowed:false,modelCalls:0,authorityWrites:0,taskClosed:false});
  }catch{return json({ok:false,error:'task_readiness_unavailable'},503)}
 }
 if(path==='/v1/admin/ledger-backup'){
  const token=h.startsWith('Bearer ')?h.slice(7):'';
  if(!await verifyGithub(token,{backup:true}))return json({ok:false,error:'unauthorized'},401);
  if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'invalid_request'},400);
  try{
   const reader=req.body?.getReader();if(!reader)return json({ok:false,error:'invalid_request'},400);
   const {value,done}=await reader.read();if(done||value.byteLength!==2||new TextDecoder().decode(value)!=='{}'||!(await reader.read()).done){await reader.cancel();return json({ok:false,error:'invalid_request'},400)}
   const x=await env.PRIVATE_GATEWAY.backup(env.SCC_BRIDGE_INTERNAL_KEY);
   if(!x||JSON.stringify(x).length>262144)return json({ok:false,error:'backup_unavailable'},503);
   return json(x);
  }catch{return json({ok:false,error:'backup_unavailable'},503)}
 }
 const ovh=/^\/v1\/test\/ovh\/(aider|codex|pullfrog|auditor)$/.exec(path);
 if(ovh){
  const id=h.startsWith('Bearer ')?await nativeIdentity(h.slice(7),ovh[1],{jwks:env.SCC_GITHUB_JWKS_JSON}):null;
  if(!id)return json({ok:false,error:'unauthorized'},401);
  if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||'')||!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'invalid_test_scope'},400);
  try{
   const reader=req.body?.getReader();if(!reader)return json({ok:false,error:'invalid_test_scope'},400);
   let size=0,raw='';const d=new TextDecoder();while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16){await reader.cancel();return json({ok:false,error:'invalid_test_scope'},400)}raw+=d.decode(value,{stream:true})}raw+=d.decode();if(raw.trim()!=='{}')return json({ok:false,error:'invalid_test_scope'},400);
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ovh-test:'+id));const testId=Array.from(new Uint8Array(hash).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
   const r=await env.PRIVATE_GATEWAY.ovhTest({id:testId,worker:ovh[1],task:'quota-metadata-v1'},env.SCC_BRIDGE_INTERNAL_KEY);
   if(!r||![200,400,401,403,409,429,502,503].includes(r.status)||!r.body)return json({ok:false,error:'gateway_unavailable'},503);
   return json(r.body,r.status,r.retryAfter?{'retry-after':r.retryAfter}:{});
  }catch{return json({ok:false,error:'gateway_unavailable'},503)}
 }
 const native=nativePath(path);
 if(native){
  const id=h.startsWith('Bearer ')?await nativeIdentity(h.slice(7),native.worker,{jwks:env.SCC_GITHUB_JWKS_JSON}):null;
  if(!id)return json({ok:false,error:'unauthorized'},401);
  if(!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'gateway_unavailable'},503);
  try{
   if(native.endpoint==='receipt'&&req.method==='GET'){const receipt=await env.PRIVATE_GATEWAY.nativeReceipt(id,native.worker,env.SCC_BRIDGE_INTERNAL_KEY);return receipt?json(receipt):json({error:'receipt_missing'},404)}
   if(native.endpoint==='models'&&req.method==='GET')return json({object:'list',data:[{id:'scc-free-native',object:'model',created:0,owned_by:'scc-gateway'}]});
   const body=await readNative(req,native.worker,native.endpoint);if(!body)return json({error:{message:'invalid_native_fixture',code:'invalid_native_fixture'}},400);
   const r=await env.PRIVATE_GATEWAY.native({...body,id},env.SCC_BRIDGE_INTERNAL_KEY);
   if(!r||![200,400,401,403,409,429,502,503].includes(r.status)||!['application/json','text/event-stream'].includes(r.contentType)||typeof r.body!=='string'||r.body.length>131072)return json({ok:false,error:'gateway_unavailable'},503);
   return new Response(r.body,{status:r.status,headers:{'content-type':r.contentType,'cache-control':'private, no-store','x-content-type-options':'nosniff',...(r.retryAfter?{'retry-after':r.retryAfter}:{}),'x-scc-model-calls':String(r.modelCalls||0)}});
  }catch{return json({ok:false,error:'gateway_unavailable'},503)}
 }
 const roleRoute=path==='/v1/role-order';
 const token=h.startsWith('Bearer ')?h.slice(7):'';
 const oidc=roleRoute?await inspectVercel(token):null;
 const permitted=!!token&&(roleRoute?oidc.ok:await verifyGithub(token,{jwks:env.SCC_GITHUB_JWKS_JSON}));
 if(!permitted)return json({ok:false,error:'unauthorized'},401,{'x-scc-auth-layer':'bridge-v4',...(oidc?{'x-scc-oidc-stage':oidc.stage}:{})});
 if(req.method!=='POST'||!['/v1/triage','/v1/role-order'].includes(path))return json({ok:false,error:'not_found'},404);
 const body=await parse(req);if(!body||(roleRoute?!['analyst','agent'].includes(body.role):body.role!=='triage'))return json({ok:false,error:'invalid_request'},400);
 if(!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'gateway_unavailable'},503);
 try{
  const response=roleRoute?await env.PRIVATE_GATEWAY.roleOrder(body,env.SCC_BRIDGE_INTERNAL_KEY):await env.PRIVATE_GATEWAY.triage(body,env.SCC_BRIDGE_INTERNAL_KEY);
  if(!response||![200,400,401,403,409,429,502,503].includes(response.status)||!response.body)return json({ok:false,error:'gateway_unavailable'},503);
  return json(response.body,response.status,{...(response.retryAfter?{'retry-after':response.retryAfter}:{}),...(response.layer?{'x-scc-auth-layer':response.layer}:{})});
 }catch{return json({ok:false,error:'gateway_unavailable'},503)}
}};
