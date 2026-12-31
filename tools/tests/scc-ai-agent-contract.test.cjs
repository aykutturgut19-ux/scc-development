'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const ai=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/ai.js');
const original={key:process.env.OPENROUTER_API_KEY,token:process.env.AI_AGENT_ACCESS_TOKEN,fetch:global.fetch};
function res(){return {statusCode:200,headers:{},payload:null,setHeader(k,v){this.headers[k]=v;return this},status(n){this.statusCode=n;return this},json(p){this.payload=p;return this}}}
async function invoke(args){const r=res();await ai({method:'POST',headers:{authorization:'Bearer test-token'},body:{question:'Ziyaret durumunu analiz et',...args}},r);return r}
test('AI provider contract: auth, mode validation, no customer rows, free model and Turkish output',async()=>{
 process.env.OPENROUTER_API_KEY='test-provider';process.env.AI_AGENT_ACCESS_TOKEN='test-token';
 let calls=[];global.fetch=async(url,opts)=>{calls.push({url,opts});if(String(url).includes('/api/metrics'))return {ok:true,json:async()=>({ok:true,counts:{visits:49,trials:6,samples:12},completed:49,periodVisits:49,monthly:[{month:'2026-11',visits:3}],customers:[{name:'PRIVATE CUSTOMER'}]})};return {ok:true,json:async()=>({choices:[{message:{content:'Özet: 49 ziyaret.'}}]})}};
 try{
  let r=await invoke({mode:'weekly'});assert.equal(r.statusCode,200);assert.match(r.payload.answer,/49/);
  assert.equal(calls.length,2);assert.match(calls[1].url,/openrouter/);
  const body=JSON.parse(calls[1].opts.body);assert.equal(body.model,'openrouter/free');
  assert.equal(body.messages[0].role,'system');assert.match(body.messages[0].content,/weekly summary/);
  assert.ok(!JSON.stringify(body).includes('PRIVATE CUSTOMER'));
  for(const mode of ['analyst','risks','actions','kpi','pipeline','data_quality','forecast']){r=await invoke({mode});assert.equal(r.statusCode,200);assert.equal(r.payload.mode,mode);assert.equal(r.payload.source,'aggregate-metrics');assert.ok(r.payload.limitations.includes('No customer-level records provided'));const sent=JSON.parse(calls.at(-1).opts.body);assert.ok(!JSON.stringify(sent).includes('PRIVATE CUSTOMER'));if(mode==='forecast')assert.match(sent.messages[0].content,/assumptions/);if(mode==='pipeline')assert.match(sent.messages[0].content,/unavailable/)}
  const count=calls.length;r=await invoke({mode:'unknown'});assert.equal(r.statusCode,400);assert.equal(calls.length,count);
  r=res();await ai({method:'POST',headers:{authorization:'Bearer wrong'},body:{question:'hello'}},r);assert.equal(r.statusCode,401);assert.equal(calls.length,count);
  r=res();await ai({method:'GET',headers:{},body:{}},r);assert.equal(r.statusCode,200);assert.equal(r.headers['Cache-Control'],'private, no-store');
 }finally{global.fetch=original.fetch;if(original.key===undefined)delete process.env.OPENROUTER_API_KEY;else process.env.OPENROUTER_API_KEY=original.key;if(original.token===undefined)delete process.env.AI_AGENT_ACCESS_TOKEN;else process.env.AI_AGENT_ACCESS_TOKEN=original.token}
});
