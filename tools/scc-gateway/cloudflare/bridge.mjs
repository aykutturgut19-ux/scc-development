import {json,parse} from './gateway.mjs';
import {verifyGithub} from './github-oidc.mjs';
import {validToken} from './quota-core.mjs';
export default {async fetch(req,env){
 const h=req.headers.get('authorization')||'';
 if(!h.startsWith('Bearer ')||!await verifyGithub(h.slice(7),{jwks:env.SCC_GITHUB_JWKS_JSON}))return json({ok:false,error:'unauthorized'},401,{'x-scc-auth-layer':'bridge-v4'});
 if(req.method!=='POST'||new URL(req.url).pathname!=='/v1/triage')return json({ok:false,error:'not_found'},404);
 const body=await parse(req);if(!body||body.role!=='triage')return json({ok:false,error:'invalid_request'},400);
 if(!validToken(env.SCC_BRIDGE_INTERNAL_KEY))return json({ok:false,error:'gateway_unavailable'},503);
 try{
  const response=await env.PRIVATE_GATEWAY.triage(body,env.SCC_BRIDGE_INTERNAL_KEY);
  if(!response||![200,400,401,403,409,429,502,503].includes(response.status)||!response.body)return json({ok:false,error:'gateway_unavailable'},503);
  return json(response.body,response.status,{...(response.retryAfter?{'retry-after':response.retryAfter}:{}),...(response.layer?{'x-scc-auth-layer':response.layer}:{})});
 }catch{return json({ok:false,error:'gateway_unavailable'},503)}
}};
