'use strict';
function redisStore(url,token,fetcher=async()=>{throw Error('OFFLINE_TRANSPORT_REQUIRED')}){
 const u=new URL(url);if(u.protocol!=='https:'||!u.hostname.endsWith('.upstash.io')||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw Error('invalid_redis_endpoint');
 if(!token)throw Error('missing_redis_token');
 async function cmd(...args){
 const r=await fetcher(u.origin,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(args),redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('redis_http_'+r.status);const j=await r.json();if(j.error)throw Error('redis_command_failed');return j.result;
 }
 return {async putOnce(k,v,ttl){if(await cmd('SET',k,v,'NX','EX',ttl)!=='OK')throw Error('session_exists');},takeAtomic:k=>cmd('GETDEL',k),put:(k,v)=>cmd('SET',k,v),get:k=>cmd('GET',k)};
}
module.exports={redisStore};
