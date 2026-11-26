'use strict';
function supabaseStore(url,key,fetcher=fetch){
 const u=new URL(url);if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('invalid_supabase_endpoint');
 if(!key)throw Error('missing_supabase_key');
 async function req(path,method='GET',body,prefer){
 const headers={apikey:key,'Content-Type':'application/json'};if(key.split('.').length===3)headers.Authorization='Bearer '+key;if(prefer)headers.Prefer=prefer;
 const r=await fetcher(u.origin+'/rest/v1/'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('supabase_http_'+r.status);return r.status===204||r.status===201?null:r.json();
 }
 const table='scc_gateway_vault';
 return {
 async putOnce(id,ciphertext,ttl){await req(table,'POST',{id,ciphertext,expires_at:new Date(Date.now()+ttl*1000).toISOString()},'return=minimal');},
 takeAtomic:id=>req('rpc/scc_gateway_take','POST',{p_id:id}),
 async put(id,ciphertext){await req(table+'?on_conflict=id','POST',{id,ciphertext,expires_at:null},'resolution=merge-duplicates,return=minimal');},
 async get(id){const rows=await req(table+'?select=ciphertext&id=eq.'+encodeURIComponent(id));return rows[0]?.ciphertext??null;}
 };
}
module.exports={supabaseStore};
