'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {requestCompletion}=require('./provider-fallback');
const ok=answer=>({ok:true,json:async()=>({choices:[{message:{content:answer}}]})});
const args={gateway:'http://127.0.0.1:3001/v1',gatewayKey:'local',openrouterKey:'remote',messages:[{role:'user',content:'test'}]};
test('primary gateway success avoids OpenRouter',async()=>{
 const calls=[];const answer=await requestCompletion({...args,fetchImpl:async(url)=>{calls.push(url);return ok('başarılı')}});
 assert.equal(answer,'başarılı');assert.equal(calls.length,1);assert.match(calls[0],/127\.0\.0\.1/);
});
test('failed gateway falls back to OpenRouter',async()=>{
 const calls=[];const answer=await requestCompletion({...args,fetchImpl:async(url)=>{calls.push(url);return calls.length===1?{ok:false}:ok('yedek')}});
 assert.equal(answer,'yedek');assert.equal(calls.length,2);assert.match(calls[1],/openrouter/);
});
test('no configured gateway uses OpenRouter',async()=>{
 const calls=[];await requestCompletion({...args,gateway:undefined,fetchImpl:async(url)=>{calls.push(url);return ok('ok')}});
 assert.equal(calls.length,1);assert.match(calls[0],/openrouter/);
});
test('public HTTP gateway rejected',async()=>{
 await assert.rejects(requestCompletion({...args,gateway:'http://example.com/v1',fetchImpl:async()=>ok('bad')}),/insecure_gateway/);
});
test('no providers configured fails closed',async()=>{
 await assert.rejects(requestCompletion({messages:[],fetchImpl:async()=>ok('bad')}),/provider_not_configured/);
});
test('all providers failing returns generic failure',async()=>{
 await assert.rejects(requestCompletion({...args,fetchImpl:async()=>({ok:false})}),/providers_unavailable/);
});
