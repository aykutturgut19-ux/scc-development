import {json} from './gateway.mjs';
import {verifyGithub} from './github-oidc.mjs';
export default {async fetch(req,env){
 const h=req.headers.get('authorization')||'';
 if(!h.startsWith('Bearer ')||!await verifyGithub(h.slice(7)))return json({ok:false,error:'unauthorized'},401);
 if(req.method!=='POST'||new URL(req.url).pathname!=='/v1/triage')return json({ok:false,error:'not_found'},404);
 try{return await env.PRIVATE_GATEWAY.fetch(req)}catch{return json({ok:false,error:'gateway_unavailable'},503)}
}};
