'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const metrics=require('../examples/agency-agents/scc-master-dashboard-integration/phase4/api/metrics.js');
const oldFetch=global.fetch;
async function invoke(cards){global.fetch=async()=>({ok:true,json:async()=>({cards:Object.entries(cards).map(([key,items])=>({key,items}))})});const res={code:200,data:null,setHeader(){return this},status(n){this.code=n;return this},json(v){this.data=v;return this}};try{await metrics({method:'GET'},res);return res}finally{global.fetch=oldFetch}}
test('future and invalid visits excluded, duplicates remain deduplicated, future months not counted as decline',async()=>{
 const records=[
 {name:'valid completed',extra:'2026-06-20 Tamamlandı',url:'https://app.notion.com/p/one'},
 {name:'duplicate',extra:'2026-06-20 Tamamlandı',url:'https://app.notion.com/p/one'},
 {name:'future',extra:'2026-12-31 Tamamlandı',url:'https://app.notion.com/p/two'},
 {name:'bad calendar day',extra:'2026-02-30 Tamamlandı',url:'https://app.notion.com/p/three'},
 {name:'missing date',extra:'Tamamlandı',url:'https://app.notion.com/p/four'}];
 const r=await invoke({visits:records,trials:[],samples:[]});
 assert.equal(r.code,200);assert.equal(r.data.counts.visits,4);
 assert.equal(r.data.completed,1);assert.equal(r.data.periodVisits,1);
 assert.equal(r.data.audit.duplicateCount,1);assert.equal(r.data.audit.futureVisits,1);
 assert.equal(r.data.audit.invalidVisitDates,2);
 assert.deepEqual(r.data.monthly,[1,0,0,0,0,0,0]);
 assert.match(r.data.audit.asOfDate,/^2026-|^20\d{2}-/);
});
test('upstream failures fail closed',async()=>{
 global.fetch=async()=>({ok:false});const res={code:200,setHeader(){return this},status(n){this.code=n;return this},json(v){this.data=v;return this}};
 try{await metrics({method:'GET'},res);assert.equal(res.code,502);assert.equal(res.data.ok,false)}finally{global.fetch=oldFetch}
});
