'use strict';
const assert=require('node:assert/strict');
const handler=require('./api/ai.js');
const oldKey=process.env.OPENROUTER_API_KEY,oldToken=process.env.AI_AGENT_ACCESS_TOKEN;
let calls=0;const originalFetch=global.fetch;
global.fetch=async()=>{calls++;throw Error('unexpected network call')};
function invoke(method,authorization,question='Özet'){
 const res={code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(v){this.body=v;return this}};
 return Promise.resolve(handler({method,headers:authorization?{authorization}:{},body:{question}},res)).then(()=>res);
}
(async()=>{
 process.env.OPENROUTER_API_KEY='synthetic-test-key';
 process.env.AI_AGENT_ACCESS_TOKEN='synthetic-test-token';
 const scenarios=[
 ['GET health','GET',undefined,'Özet',200],
 ['wrong method','PUT','Bearer synthetic-test-token','Özet',405],
 ['missing auth','POST',undefined,'Özet',401],
 ['incorrect auth','POST','Bearer incorrect','Özet',401],
 ['empty question','POST','Bearer synthetic-test-token','',400],
 ['oversized question','POST','Bearer synthetic-test-token','x'.repeat(601),400]];
 for(const [label,method,auth,question,expected] of scenarios){
  const result=await invoke(method,auth,question);
  assert.equal(result.code,expected,label);
  assert.equal(result.headers['Cache-Control'],'private, no-store',label);
  assert.equal(calls,0,label+' must not call network');
 }
 delete process.env.OPENROUTER_API_KEY;
 const r=await invoke('POST','Bearer synthetic-test-token');
 assert.equal(r.code,503);assert.equal(calls,0);
 console.log(JSON.stringify({passed:7,failed:0,networkCalls:0,scope:'Phase4 AI handler rejection and privacy regression; synthetic credentials'}));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>{
 if(oldKey===undefined)delete process.env.OPENROUTER_API_KEY;else process.env.OPENROUTER_API_KEY=oldKey;
 if(oldToken===undefined)delete process.env.AI_AGENT_ACCESS_TOKEN;else process.env.AI_AGENT_ACCESS_TOKEN=oldToken;
 global.fetch=originalFetch;
});