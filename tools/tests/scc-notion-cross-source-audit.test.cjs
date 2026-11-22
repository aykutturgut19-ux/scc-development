'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {readAll,audit}=require('../scc-calendar/audit.cjs');
const row=(url,props)=>({url,properties:props});
const event=(type,url,key)=>row('event-'+url,{'Tür':{select:{name:type}},Kaynak:{url},'Aktarım anahtarı':{rich_text:[{plain_text:key}]}});
test('reconcile visits, trials and samples without exposing customer details',()=>{
 const data={visits:[row('v1',{Durum:{select:{name:'Tamamlandı'}}}),row('v2',{Durum:{select:{name:'Planlandı'}}})],trials:[row('t1',{Tarih:{date:{start:'2026-11-20'}}})],samples:[row('s1',{'Gönderim tarihi':{date:{start:'2026-11-20'}}})],calendar:[event('Ziyaret','v1','k1'),event('Numune sevki','s1','k2')]};
 const j=audit(data);assert.equal(j.coverage.visits.matched,1);assert.equal(j.coverage.visits.notApplicable,1);assert.equal(j.coverage.trials.missing,1);assert.equal(j.coverage.samples.matched,1);assert.ok(!JSON.stringify(j).includes('v1'));assert.equal(j.readOnly,true);
});
test('pagination consumes all pages and never uses write methods',async()=>{
 let calls=0;const fetcher=async(url,opts)=>{calls++;assert.equal(opts.method,'POST');assert.match(url,/\/query$/);const body=JSON.parse(opts.body);return {ok:true,json:async()=>calls===1?{results:[{id:'a'}],has_more:true,next_cursor:'next'}:{results:[{id:'b'}],has_more:false}}};
 const rows=await readAll('source',fetcher,'dummy');assert.equal(rows.length,2);assert.equal(calls,2);
});
test('pagination failure is explicit, never silently partial',async()=>{
 await assert.rejects(readAll('source',async()=>({ok:true,json:async()=>({results:[],has_more:true})}),'dummy'),/Missing next_cursor/);
});
