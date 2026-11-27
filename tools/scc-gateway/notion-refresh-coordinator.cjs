'use strict';
const {refresh}=require('./notion-oauth-client.cjs');
// Store contract: exclusive lease, durable compare-and-swap, release by owner.
// Never retry the provider exchange after an ambiguous network failure.
async function renew({id,store,decode,encode,fetcher=fetch}){
 return store.withExclusiveLease(id,async()=>{
  const old=await store.get(id);
  if(!old)throw Error('authorization_missing');
  const previous=await decode(id,old);
  const next=await refresh({token_endpoint:previous.token_endpoint},previous.client_id,previous,fetcher);
  const updated={...previous,...next,refreshed_at:new Date().toISOString()};
  const encrypted=await encode(id,updated);
  for(let i=0;i<3;i++){
   try{
    if(await store.compareAndSwap(id,old,encrypted))return {ok:true,refresh_available:!!updated.refresh_token};
    if(await store.get(id)===encrypted)return {ok:true,refresh_available:!!updated.refresh_token};
    throw Error('refresh_persistence_conflict');
   }catch(e){if(e.message==='refresh_persistence_conflict'||i===2)throw e;}
  }
 });
}
module.exports={renew};
