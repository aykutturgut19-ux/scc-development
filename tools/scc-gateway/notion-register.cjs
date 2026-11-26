'use strict';
const {discover}=require('./notion-oauth-client.cjs');
async function register(redirectUri,fetcher=fetch){
 const u=new URL(redirectUri);
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/api/scc/oauth/notion/callback')throw Error('invalid_callback');
 const m=await discover(fetcher);
 if(!m.registration_endpoint)throw Error('registration_unsupported');
 const r=await fetcher(m.registration_endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'SCC Central Gateway',redirect_uris:[u.toString()],grant_types:['authorization_code','refresh_token'],response_types:['code'],token_endpoint_auth_method:'none'}),redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('registration_http_'+r.status);
 const j=await r.json();
 if(typeof j.client_id!=='string'||!j.client_id||j.token_endpoint_auth_method!=='none')throw Error('invalid_client_registration');
 return j;
}
module.exports={register};
