'use strict';
const crypto=require('node:crypto');
const b64=b=>b.toString('base64url');
function begin({authorizationEndpoint,clientId,redirectUri,resource}){
 const endpoint=new URL(authorizationEndpoint);
 if(endpoint.protocol!=='https:'||endpoint.hostname!=='mcp.notion.com')throw Error('untrusted_authorization_endpoint');
 const callback=new URL(redirectUri);
 if(callback.protocol!=='https:'&&!(callback.protocol==='http:'&&callback.hostname==='127.0.0.1'))throw Error('unsafe_callback');
 if(resource!=='https://mcp.notion.com/mcp')throw Error('unexpected_resource');
 const verifier=b64(crypto.randomBytes(32)),state=b64(crypto.randomBytes(32));
 const challenge=b64(crypto.createHash('sha256').update(verifier).digest());
 for(const [k,v] of Object.entries({response_type:'code',client_id:clientId,redirect_uri:redirectUri,resource,state,code_challenge:challenge,code_challenge_method:'S256'}))endpoint.searchParams.set(k,v);
 return {url:endpoint.toString(),session:{state,verifier,redirectUri,clientId,resource,expires:Date.now()+300000}};
}
function consume(session,callbackUrl){
 if(!session||session.used||Date.now()>session.expires)throw Error('expired_or_used_session');
 const u=new URL(callbackUrl),expected=new URL(session.redirectUri);
 if(u.origin!==expected.origin||u.pathname!==expected.pathname)throw Error('callback_mismatch');
 const state=u.searchParams.get('state')||'';
 const a=Buffer.from(state),b=Buffer.from(session.state);
 if(a.length!==b.length||!crypto.timingSafeEqual(a,b))throw Error('state_mismatch');
 const code=u.searchParams.get('code');if(!code||u.searchParams.has('error'))throw Error('authorization_failed');
 session.used=true;
 return new URLSearchParams({grant_type:'authorization_code',code,client_id:session.clientId,redirect_uri:session.redirectUri,code_verifier:session.verifier,resource:session.resource});
}
module.exports={begin,consume};
