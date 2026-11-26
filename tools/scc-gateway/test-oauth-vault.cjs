'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {vault}=require('./oauth-vault.cjs'),{redisStore}=require('./oauth-redis.cjs');
(async()=>{
 const map=new Map(),calls=[];
 const mock=async(url,opts)=>{const [op,k,v,...flags]=JSON.parse(opts.body);calls.push(op);let result=null;if(op==='SET'){if(!flags.includes('NX')||!map.has(k)){map.set(k,v);result='OK';}}else if(op==='GET')result=map.get(k)??null;else if(op==='GETDEL'){result=map.get(k)??null;map.delete(k);}return {ok:true,json:async()=>({result})};};
 const store=redisStore('https://synthetic.upstash.io','synthetic',mock),key=crypto.randomBytes(32),v=vault(key,store),state=crypto.randomBytes(32).toString('base64url');
 await v.saveSession(state,{state,expires:Date.now()+300000,verifier:'synthetic-verifier'});
 await assert.rejects(v.saveSession(state,{state,expires:Date.now()+300000}),/session_exists/);
 const results=await Promise.allSettled([v.takeSession(state),v.takeSession(state)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 await v.saveToken({access_token:'synthetic-token'});assert.equal((await v.readToken()).access_token,'synthetic-token');
 const id='scc:oauth:notion:token';assert.ok(!map.get(id).includes('synthetic-token'));
 const b=Buffer.from(map.get(id),'base64url');b[30]^=1;map.set(id,b.toString('base64url'));await assert.rejects(v.readToken());
 const expired=crypto.randomBytes(32).toString('base64url');await v.saveSession(expired,{state:expired,expires:0});await assert.rejects(v.takeSession(expired),/session_expired/);
 assert.throws(()=>redisStore('https://example.org','x'),/invalid_redis_endpoint/);
 console.log('SCC_OAUTH_VAULT_MOCK_OK');
})().catch(e=>{console.error(e.message);process.exitCode=1});
