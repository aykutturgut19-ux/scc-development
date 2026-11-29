'use strict';
const origin='https://mcp.notion.com';
async function discover(fetcher=async()=>{throw Error('OFFLINE_TRANSPORT_REQUIRED')}){
 const r=await fetcher(origin+'/.well-known/oauth-authorization-server',{redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('metadata_http_'+r.status);
 const m=await r.json();
 if(m.issuer!==origin)throw Error('issuer_mismatch');
 for(const k of ['authorization_endpoint','token_endpoint','registration_endpoint']){
  if(!m[k]){if(k==='registration_endpoint')continue;throw Error('missing_'+k);}
  if(new URL(m[k]).origin!==origin)throw Error('untrusted_'+k);
 }
 if(!m.code_challenge_methods_supported?.includes('S256'))throw Error('pkce_unsupported');
 return m;
}
async function tokenExchange(metadata,form,fetcher=async()=>{throw Error('OFFLINE_TRANSPORT_REQUIRED')}){
 if(new URL(metadata.token_endpoint).origin!==origin)throw Error('untrusted_token_endpoint');
 const r=await fetcher(metadata.token_endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form,redirect:'error',signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error('token_http_'+r.status);
 const j=await r.json();
 if(typeof j.access_token!=='string'||!j.access_token||String(j.token_type).toLowerCase()!=='bearer')throw Error('invalid_token_response');
 return j;
}
async function refresh(metadata,clientId,previous,fetcher=async()=>{throw Error('OFFLINE_TRANSPORT_REQUIRED')}){
 if(!previous.refresh_token)throw Error('reauthorization_required');
 const next=await tokenExchange(metadata,new URLSearchParams({grant_type:'refresh_token',client_id:clientId,refresh_token:previous.refresh_token}),fetcher);
 return {...next,refresh_token:next.refresh_token||previous.refresh_token};
}
module.exports={discover,tokenExchange,refresh};
if(require.main===module)discover().then(m=>console.log(JSON.stringify({issuer:m.issuer,registrationSupported:!!m.registration_endpoint,refreshAdvertised:m.grant_types_supported?.includes('refresh_token')??null}))).catch(e=>{console.error(e.message);process.exitCode=1});
