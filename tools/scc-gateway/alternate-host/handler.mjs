import {verifyGithub,nativeIdentity} from './probe-oidc.mjs';
import {inspectVercel} from '../cloudflare/vercel-oidc.mjs';
import {validRequest} from '../cloudflare/quota-core.mjs';
import {ovhHoldRemaining} from '../cloudflare/ovh-provider-hold.mjs';
const reply=(body,status,extra={})=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'private, no-store','x-content-type-options':'nosniff',...extra}});
async function read(req){
 if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')||''))return null;
 try{const r=req.body?.getReader();if(!r)return null;let size=0,s='';const d=new TextDecoder();while(true){const {done,value}=await r.read();if(done)break;size+=value.byteLength;if(size>256){await r.cancel();return null}s+=d.decode(value,{stream:true})}return JSON.parse(s+d.decode())}catch{return null}
}
// This deployed handler has no inference code. Its only database operation is a private status read.
// External OIDC is verified cryptographically before any response revealing readiness.
export function createHandler({now=Date.now,fetcher,statusReader}={}){
 return async req=>{
  const path=new URL(req.url).pathname.replace(/^(?:\/functions\/v1)?\/scc-central-pilot(?=\/)/,'');
  const native=/^\/v1\/native\/(aider|codex|pullfrog|auditor)\/probe$/.exec(path);
  if(!native&&!['/v1/triage','/v1/role-order'].includes(path))return reply({ok:false,error:'not_found'},404);
  const auth=req.headers.get('authorization')||'',token=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(!token||token.length>8192)return reply({ok:false,error:'unauthorized'},401);
  let identity;
  if(native)identity=await nativeIdentity(token,native[1],{now,fetcher});
  else if(path==='/v1/role-order')identity=(await inspectVercel(token,{now,fetcher})).ok;
  else identity=await verifyGithub(token,{now,fetcher});
  if(!identity)return reply({ok:false,error:'unauthorized'},401);
  const x=await read(req);
  if(native?(!x||typeof x!=='object'||Object.keys(x).length!==0||Array.isArray(x)):(!validRequest(x)||(path==='/v1/triage')!==(x.role==='triage')))return reply({ok:false,error:'invalid_request'},400);
  // No inference before exclusive cutover, reviewed provider eligibility, and DB configuration.
  // Never imply the provider was called. Keep long upstream hold visible for operator diagnostics.
  let state;try{if(typeof statusReader!=='function')throw Error('missing_status_reader');state=await statusReader()}catch{return reply({ok:false,error:'alternate_host_status_unavailable',modelCalls:0,oidcVerified:true,databaseVerified:false},503)}
  // Even an active flag cannot enable inference in this diagnostic-only build.
  return reply({ok:false,error:'alternate_host_cutover_required',modelCalls:0,oidcVerified:true,databaseVerified:true,cutoverActive:state.active,ovhHoldSeconds:Math.max(ovhHoldRemaining(now()),Math.max(0,Math.ceil((state.ovhHoldUntil-now())/1000)))},503);
 };
}
