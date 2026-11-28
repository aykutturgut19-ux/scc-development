'use strict';
const crypto=require('node:crypto');
const {supabaseStore}=require('../scc-gateway/oauth-supabase.cjs');
const {refresh}=require('../scc-gateway/notion-oauth-client.cjs');
const base='https://ejprvnsbptlrjyitlazl.supabase.co';
function codec(secret){
 if(typeof secret!=='string'||secret.length<32)throw Error('vault_not_configured');
 const key=crypto.createHash('sha256').update(secret).digest();
 return {decode(id,encoded){const b=Buffer.from(encoded,'base64url');if(b.length<29)throw Error('vault_token_invalid');const d=crypto.createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAAD(Buffer.from(id));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]));},encode(id,value){const iv=crypto.randomBytes(12),c=crypto.createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(id));const body=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body]).toString('base64url');}};
}
function valid(t){if(!t||typeof t.access_token!=='string'||!t.access_token)throw Error('vault_token_invalid');return t}
function expiry(t){const at=typeof t.refreshed_at==='string'?Date.parse(t.refreshed_at):Number(t.created_at);const ttl=Number(t.expires_in);return Number.isFinite(at)&&Number.isFinite(ttl)&&ttl>0?at+ttl*1000:null}
async function createAuth({env=process.env,fetcher=fetch,logger=()=>{},now=Date.now}={}){
 const k=env.CCI_SUPABASE_SECRET_KEY,s=env.SCC_OAUTH_VAULT_KEY;if(!k)throw Error('vault_not_configured');const {decode,encode}=codec(s);
 const h={apikey:k,'Content-Type':'application/json'};if(k.split('.').length===3)h.Authorization='Bearer '+k;
 const response=await fetcher(base+'/rest/v1/scc_gateway_vault?select=id&id=like.scc%3Aoauth%3Anotion%3Apilot%3A*&limit=2',{headers:h,redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error('vault_http_'+response.status);
 const rows=await response.json();if(!Array.isArray(rows)||rows.length!==1||!/^scc:oauth:notion:pilot:[A-Za-z0-9_-]+$/.test(rows[0].id))throw Error('vault_identity_ambiguous');
 const id=rows[0].id,store=supabaseStore(base,k,fetcher);
 return createSession({id,store,decode,encode,fetcher,logger,now});
}
function createSession({id,store,decode,encode,fetcher=fetch,logger=()=>{},now=Date.now}){
 let renewed=false;
 async function read(){if(await store.get('scc:refresh-lock:'+id))throw Error('vault_refresh_locked');const raw=await store.get(id);if(!raw)throw Error('vault_token_missing');const t=valid(await decode(id,raw));if(t.reauth_required===true)throw Error('reauthorization_required');return {raw,t}}
 async function rotate(expected){
  if(renewed)throw Error('notion_refresh_retry_exhausted');renewed=true;
  try{return await store.withExclusiveLease(id,async()=>{
   const old=await store.get(id);if(!old)throw Error('vault_token_missing');const previous=valid(await decode(id,old));
   if(previous.reauth_required===true)throw Error('reauthorization_required');
   if(old!==expected.raw){logger({stage:'refresh_reused_newer',status:200});return previous.access_token;}
   if(!previous.refresh_token||!previous.client_id||!previous.token_endpoint)throw Error('reauthorization_required');
   let started=false;
   async function persist(next){const encrypted=await encode(id,next);for(let i=0;i<3;i++){try{if(await store.compareAndSwap(id,old,encrypted))return;if(await store.get(id)===encrypted)return;throw Error('refresh_persistence_conflict')}catch(e){if(e.message==='refresh_persistence_conflict'||i===2)throw e}}}
   try{
    started=true;logger({stage:'notion_refresh_attempt',status:0});
    const next=await refresh({token_endpoint:previous.token_endpoint},previous.client_id,previous,fetcher);
    const updated={...previous,...next,refreshed_at:new Date(now()).toISOString()};delete updated.reauth_required;
    await persist(updated);logger({stage:'notion_refresh_persisted',status:200});return updated.access_token;
   }catch(e){
    if(/^token_http_(400|401|403)$/.test(e.message)){
     try{await persist({...previous,reauth_required:true,refresh_rejected_at:new Date(now()).toISOString()})}catch{const failure=Error('refresh_outcome_uncertain');failure.retainLease=true;throw failure}
     logger({stage:'notion_refresh_rejected',status:400});throw Error('reauthorization_required');
    }
    if(started){const failure=Error('refresh_outcome_uncertain');failure.retainLease=true;throw failure}throw e;
   }
  })}catch(e){if(e.message==='supabase_http_409')throw Error('vault_refresh_locked');throw e}
 }
 let observed;
 return {async initial(){observed=await read();const until=expiry(observed.t);if(until!==null&&until<=now()+120000)return rotate(observed);return observed.t.access_token},async on401(){if(!observed)throw Error('vault_token_missing');return rotate(observed)}};
}
module.exports={createAuth,createSession,codec,expiry};
