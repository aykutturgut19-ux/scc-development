import {json,parse} from './gateway.mjs';
import {verifyGithub} from './github-oidc.mjs';
import {validToken} from './quota-core.mjs';
export default {async fetch(req,env){
 const h=req.headers.get('authorization')||'';
 if(!h.startsWith('Bearer ')||!await verifyGithub(h.slice(7),{jwks:env.SCC_GITHUB_JWKS_JSON}))return json({ok:false,error:'unauthorized'},401,{'x-scc-auth-layer':'bridge-v3'});
 if(req.method!=='POST'||new URL(req.url).pathname!=='/v1/triage')return json({ok:false,error:'not_found'},404);
 const body=await parse(req);if(!body||body.role!=='triage')return json({ok:false,error:'invalid_request'},400);
 if(!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'gateway_unavailable'},503);
 try{
  const response=await env.PRIVATE_GATEWAY.fetch(new Request('https://private-gateway.invalid/v1/triage',{method:'POST',headers:{'content-type':'application/json','x-scc-bridge-auth':env.SCC_BRIDGE_INTERNAL_KEY},body:JSON.stringify(body)}));
  return response;
 }catch{return json({ok:false,error:'gateway_unavailable'},503)}
}};
