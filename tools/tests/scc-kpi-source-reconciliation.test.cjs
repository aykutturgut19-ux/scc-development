'use strict';
// SCC KPI reconciliation guard. Pure functions; never writes to Notion.
// Run: node --test tools/tests/scc-kpi-source-reconciliation.test.cjs
const test=require('node:test');const assert=require('node:assert/strict');
const START='2026-06-01';
function sourceId(row){const url=String(row.url||'');const m=url.match(/([0-9a-f]{32})(?:[/?#]|$)/i);return m?m[1].toLowerCase():null}
function canonicalPlant(row){let rel=[];try{rel=JSON.parse(row.Fabrika||'[]')}catch{};const id=rel.length===1?String(rel[0]).match(/([0-9a-f]{32})(?:[/?#]|$)/i)?.[1]?.toLowerCase():null;return id||null}
function reconcile(rows,{now='2026-11-21',start=START,physicalOnly=false}={}){
const seen=new Set(),accepted=[],excluded=[];
for(const r of rows){const id=sourceId(r),date=String(r['date:Tarih:start']||'').slice(0,10),plant=canonicalPlant(r),status=String(r.Durum||'').trim();
let reason=!id?'missing_id':!/^\d{4}-\d{2}-\d{2}$/.test(date)?'invalid_date':date<start?'before_period':date>now?'future':!plant?'ambiguous_plant':null;
if(!reason&&physicalOnly&&(!/^End\\.? Deneme$/i.test(String(r['Kaynak aksiyon']||'').trim())||status==='İptal'))reason='physical_confirmation_missing';
if(!reason&&!physicalOnly&&status!=='Tamamlandı')reason='not_completed';
const key=plant+'|'+date;
if(!reason&&seen.has(key))reason='same_plant_same_day_duplicate';
if(reason){excluded.push({id,reason});continue}
seen.add(key);accepted.push({id,date,plant})
}
return {accepted,excluded,actual:accepted.length,needsReview:excluded.filter(x=>['missing_id','ambiguous_plant','physical_confirmation_missing'].includes(x.reason)).length}
}
test('visit counts only completed, in-period, uniquely identified plant/day',()=>{const p='a'.repeat(32),u=n=>'https://app.notion.com/p/'+String(n).repeat(32);const base={Fabrika:JSON.stringify([u('a')]),Durum:'Tamamlandı','date:Tarih:start':'2026-10-05'};const rows=[{...base,url:u('1')},{...base,url:u('2')},{...base,url:u('3'),'date:Tarih:start':'2026-05-30'},{...base,url:u('4'),'date:Tarih:start':'2026-12-01'},{...base,url:u('5'),Durum:'Planlandı','date:Tarih:start':'2026-10-06'},{...base,url:u('6'),Fabrika:'[]','date:Tarih:start':'2026-10-07'}];const r=reconcile(rows);assert.equal(r.actual,1);assert.deepEqual(r.excluded.map(x=>x.reason),['same_plant_same_day_duplicate','before_period','future','not_completed','ambiguous_plant'])});
test('physical trial without explicit confirmation cannot count',()=>{const u=n=>'https://app.notion.com/p/'+String(n).repeat(32);const r=reconcile([{url:u('1'),Fabrika:JSON.stringify([u('a')]),'date:Tarih:start':'2026-09-01',Durum:'Analiz bekliyor','Kaynak aksiyon':'End. Deneme'}],{physicalOnly:true});assert.equal(r.actual,1);const unknown=reconcile([{url:u('1'),Fabrika:JSON.stringify([u('a')]),'date:Tarih:start':'2026-09-01',Durum:''}],{physicalOnly:true});assert.equal(unknown.actual,0)});
module.exports={reconcile};
