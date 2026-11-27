'use strict';
const assert=require('node:assert/strict');
const {renew}=require('./notion-refresh-coordinator.cjs');
async function main(){
 let value=JSON.stringify({client_id:'mock',token_endpoint:'https://mcp.notion.com/token',refresh_token:'old',access_token:'old-access'}),calls=0,locked=false,fail=1;
 const store={async withExclusiveLease(id,fn){assert(!locked);locked=true;let retain=false;try{return await fn()}catch(e){retain=e.retainLease===true;throw e}finally{if(!retain)locked=false}},async get(){return value},async compareAndSwap(id,old,next){assert(locked);if(fail-- >0)throw Error('transient');if(value!==old)return false;value=next;return true}};
 const args={id:'mock',store,decode:(_,v)=>JSON.parse(v),encode:(_,v)=>JSON.stringify(v),fetcher:async(url,opts)=>{calls++;assert.equal(opts.body.get('refresh_token'),'old');return {ok:true,json:async()=>({access_token:'new',refresh_token:'rotated',token_type:'Bearer'})}}};
 assert.deepEqual(await renew(args),{ok:true,refresh_available:true});assert.equal(calls,1);assert.equal(JSON.parse(value).refresh_token,'rotated');assert.equal(locked,false);
 await assert.rejects(()=>renew({...args,fetcher:async()=>({ok:false,status:401})}),/token_http_401/);assert.equal(JSON.parse(value).refresh_token,'rotated');
 let uncertainCalls=0;
 await assert.rejects(()=>renew({...args,fetcher:async()=>{uncertainCalls++;throw Error('network timeout')}}),e=>e.message==='refresh_outcome_uncertain'&&e.retainLease===true);
 assert.equal(uncertainCalls,1);assert.equal(locked,true);assert.equal(JSON.parse(value).refresh_token,'rotated');
 locked=false;
 store.compareAndSwap=async()=>{throw Error('database unavailable')};
 await assert.rejects(()=>renew({...args,fetcher:async()=>({ok:true,json:async()=>({access_token:'newer',refresh_token:'rotated-again',token_type:'Bearer'})})}),e=>e.retainLease===true);
 assert.equal(locked,true);
 console.log('SCC_REFRESH_COORDINATOR_MOCK_OK');
}
main().catch(e=>{console.error(e);process.exitCode=1});
