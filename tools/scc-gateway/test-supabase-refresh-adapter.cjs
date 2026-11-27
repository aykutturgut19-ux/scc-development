'use strict';
const assert=require('node:assert/strict');
const {supabaseStore}=require('./oauth-supabase.cjs');
const db=new Map();
const response=(status,body)=>({ok:status<300,status,json:async()=>body});
async function mock(url,o){
 const u=new URL(url),id=u.searchParams.get('id')?.slice(3),old=u.searchParams.get('ciphertext')?.slice(3),b=o.body?JSON.parse(o.body):null;
 if(o.method==='POST'){if(db.has(b.id))return response(409);db.set(b.id,b.ciphertext);return response(201);}
 if(o.method==='GET')return response(200,db.has(id)?[{ciphertext:db.get(id)}]:[]);
 if(o.method==='PATCH'){if(db.get(id)!==old)return response(200,[]);db.set(id,b.ciphertext);return response(200,[{id}]);}
 if(o.method==='DELETE'){if(db.get(id)===old)db.delete(id);return response(204);}
 throw Error('unexpected request');
}
(async()=>{const s=supabaseStore('https://example.supabase.co','synthetic',mock);
 await s.put('pilot','old');
 await s.withExclusiveLease('pilot',async()=>{
  await assert.rejects(s.withExclusiveLease('pilot',async()=>assert.fail()),/409/);
  assert.equal(await s.compareAndSwap('pilot','wrong','new'),false);
  assert.equal(await s.compareAndSwap('pilot','old','new'),true);
 });
 assert.equal(await s.get('pilot'),'new');
 await assert.rejects(s.withExclusiveLease('pilot',async()=>{throw Error('synthetic failure')}),/synthetic failure/);
 await s.withExclusiveLease('pilot',async()=>{});
 assert.equal(db.size,1);
 await assert.rejects(s.withExclusiveLease('pilot',async()=>{const e=Error('uncertain');e.retainLease=true;throw e}),/uncertain/);
 await assert.rejects(s.withExclusiveLease('pilot',async()=>assert.fail()),/409/);
 assert.equal(db.size,2);
 console.log('SCC_SUPABASE_ADAPTER_MOCK_OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
