'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {requestCompletion}=require('./provider-fallback');
const ok=answer=>({ok:true,json:async()=>({choices:[{message:{content:answer}}]})});
const args={gateway:'http://127.0.0.1:3001/v1',gatewayKey:'local',openrouterKey:'remote',messages:[{role:'user',content:'test'}]};
test('timed-out FreeLLMAPI falls back to OpenRouter',async()=>{
 let calls=0;
 const answer=await requestCompletion({...args,providerTimeoutMs:10,fetchImpl:async(url,options)=>{
  calls++;
  if(calls===1)return new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('timeout')),{once:true}));
  assert.match(url,/openrouter/);
  return ok('yedek');
 }});
 assert.equal(answer,'yedek');assert.equal(calls,2);
});
test('caller abort does not trigger fallback',async()=>{
 const controller=new AbortController();let calls=0;
 await assert.rejects(requestCompletion({...args,signal:controller.signal,fetchImpl:async()=>{
  calls++;controller.abort();throw Error('aborted');
 }}),/providers_unavailable/);
 assert.equal(calls,1);
});
test('reject credentials embedded in gateway URL',async()=>{
 await assert.rejects(requestCompletion({...args,gateway:'https://user:pass@example.com/v1'}),/invalid_gateway_url/);
});
test('reject query parameters in gateway URL',async()=>{
 await assert.rejects(requestCompletion({...args,gateway:'https://example.com/v1?token=secret'}),/invalid_gateway_url/);
});
