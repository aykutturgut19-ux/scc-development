'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {build,sync,key,validDate}=require('../scc-calendar/sync.cjs');
const rt=s=>[{plain_text:s}];
function visit(id,status='Tamamlandı',date='2026-11-20',follow=null){return {id,url:'https://www.notion.so/'+id,properties:{Ziyaret:{title:rt('Çimsa Mersin')},Durum:{select:{name:status}},Tarih:{date:{start:date}},'Takip tarihi':{date:follow?{start:follow}:null}}}}
test('completed visit produces date, source URL and stable idempotency key',()=>{
 const v=visit('a'.repeat(32));const p=build(v).properties;
 assert.equal(p['Aktarım anahtarı'].rich_text[0].text.content,'AGENDA-Ziyaret-'+v.id);
 assert.equal(p.Kaynak.url,v.url);assert.equal(p.Tarih.date.start,'2026-11-20');
});
test('incomplete and invalid dates are not synced',()=>{
 assert.equal(build(visit('a'.repeat(32),'Planlandı')),null);
 assert.equal(build(visit('a'.repeat(32),'Tamamlandı','2026-02-30')),null);
 assert.equal(validDate('2026-11-20'),true);
});
test('existing key prevents duplicates across repeat runs',async()=>{
 const v=visit('a'.repeat(32));const events=[{properties:{'Aktarım anahtarı':{rich_text:rt(key('Ziyaret',v))}}}];
 const r=await sync({visits:[v],events,apply:true,create:()=>{throw Error('duplicate')}});
 assert.equal(r.pending,0);assert.equal(r.created,0);
});
test('legacy source URL prevents duplicate visit when key absent',async()=>{
 const v=visit('b'.repeat(32));const r=await sync({visits:[v],events:[{properties:{Kaynak:{url:v.url}}}]});
 assert.equal(r.pending,0);
});
test('visit and follow-up create once, then no duplicate',async()=>{
 const v=visit('c'.repeat(32),'Tamamlandı','2026-11-20','2026-11-25');
 const calls=[];const first=await sync({visits:[v],events:[],apply:true,create:async p=>{calls.push(p);return {id:'new'}}});
 assert.equal(first.created,2);assert.equal(calls[1].properties.Tür.select.name,'Takip');
 const events=calls.map(p=>({properties:{'Aktarım anahtarı':{rich_text:rt(p.properties['Aktarım anahtarı'].rich_text[0].text.content)}}}));
 const second=await sync({visits:[v],events,apply:true,create:async()=>{throw Error('duplicate')}});
 assert.equal(second.created,0);
});
test('dry-run never creates records',async()=>{
 const r=await sync({visits:[visit('d'.repeat(32))],events:[],create:async()=>{throw Error('unexpected')}});
 assert.equal(r.pending,1);assert.equal(r.created,0);
});
