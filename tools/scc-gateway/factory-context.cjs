'use strict';
const assert=require('node:assert/strict');
const ids=Object.freeze({plants:'928e16fb-52aa-4d6a-9938-1664f4d36bda',visits:'9c74a4c3-4097-4331-af42-c693b51d4365',samples:'c19ba00c-8c40-45a4-b31e-fb1f6638445a',trials:'9f7d73c0-955a-4ad9-888a-fa1c403b087f',market:'0562459e-0a55-4744-94a2-8274de9acb7d',capacity:'86528af3-d5d9-46ea-9109-4998111a3089'});
const views=Object.freeze({plants:'41522dad-c33a-8172-9d82-000cf6f92efa',visits:'a3e4c22b-c140-49cb-8090-94878eef40d8',samples:'c395e210-b1cf-41e4-a0e2-2d73ef38cfb6',trials:'559a4830-8e9d-4c85-8f50-78cdb67a6bfc',market:'41722dad-c33a-817c-b31e-000ce4278f49',capacity:'69aa30f1-4454-474d-be1c-fa7f5c370c0d'});
function notionId(value){
 if(typeof value!=='string')return null;
 if(/^[a-f0-9]{32}$/i.test(value))return value.toLowerCase();
 if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value))return value.replaceAll('-','').toLowerCase();
 try{const u=new URL(value);if(u.protocol!=='https:'||!['app.notion.com','www.notion.so','notion.so'].includes(u.hostname)||u.username||u.password)return null;return u.pathname.match(/([a-f0-9]{32})\/?$/i)?.[1]?.toLowerCase()||null}catch{return null}
}
function relations(row,key='Fabrika'){let a=row[key];try{if(typeof a==='string')a=JSON.parse(a)}catch{return []}return Array.isArray(a)?a.map(notionId):[]}
function date(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(x))return null;const d=x.slice(0,10);const t=new Date(d+'T00:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===d?d:null}
const clean=x=>typeof x==='string'&&x.trim()&&!/^(?:rollupResult|formulaResult):/.test(x)?x.trim().slice(0,500):null;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const config={
 visits:{date:'date:Tarih:start',title:'Ziyaret',ok:x=>x.Durum==='Tamamlandı'},
 samples:{date:'date:Gönderim tarihi:start',title:'Numune',ok:x=>['Gönderildi','Teslim edildi','Laboratuvar testi','Olumlu','Olumsuz','Beklemede'].includes(x.Durum)},
 trials:{date:'date:Tarih:start',title:'Deneme',ok:x=>x.Durum!=='Planlandı'&&(x['Kaynak aksiyon']==='End. Deneme'||['Sürüyor','Analiz bekliyor','Başarılı','Tekrar gerekli','Başarısız'].includes(x.Durum))}
};
function build(sets,{asOf=new Date().toISOString().slice(0,10)}={}){
 assert(date(asOf)===asOf);const map=new Map(),audit={};
 for(const k of Object.keys(ids)){assert(Array.isArray(sets[k]),'incomplete_'+k);const seen=new Set();for(const row of sets[k]){const id=notionId(row.url);assert(id&&!seen.has(id),'invalid_or_duplicate_'+k);seen.add(id)}}
 for(const x of sets.plants){const id=notionId(x.url);map.set(id,{id,name:clean(x.Firma),city:clean(x['Şehir']),scope:clean(x['Kayıt kapsamı']),supplier:clean(x['Mevcut katkı tedarikçisi']),currentProductDose:clean(x['Mevcut ürün ve dozaj']),grindingDose:num(x['ÖY dozaj g/t']),strengthDose:num(x['DA dozaj g/t']),clinkerCapacity:num(x['Klinker kapasitesi t/yıl']),market:null,capacity:[],marketLinks:relations(x,'Pazar tahmini'),capacityLinks:relations(x,'Kullanılan kapasite kayıtları'),latest:{visits:null,samples:null,trials:null}})}
 for(const [k,c] of Object.entries(config)){
  const a={total:sets[k].length,matched:0,ambiguous:0,unmatched:0,missingDate:0,eligible:0};audit[k]=a;
  for(const x of sets[k]){
   const r=relations(x);if(r.length>1){a.ambiguous++;continue}if(r.length!==1||!map.has(r[0])){a.unmatched++;continue}a.matched++;
   const d=date(x[c.date]);if(!d){a.missingDate++;continue}if(d>asOf||!c.ok(x))continue;a.eligible++;
   const f=map.get(r[0]);const record={id:notionId(x.url),date:d,title:clean(x[c.title]),status:clean(x.Durum)};
   if(k==='samples')Object.assign(record,{product:clean(x['Ürün adı']),kg:num(x['Miktar kg']),targetDose:num(x['Hedef dozaj g/t'])});
   if(k==='trials')Object.assign(record,{dose:num(x['Dozaj g/t']),doseAlternatives:clean(x['Deneme dozajları g/t']),cement:clean(x['Çimento tipi'])});
   const old=f.latest[k];if(!old||d>old.date||(d===old.date&&record.id>old.id))f.latest[k]=record;
  }
 }
 for(const key of ['market','capacity']){
  const stats={total:sets[key].length,matched:0,unmatched:0,conflict:0};audit[key]=stats;
  const seen=new Set();
  for(const x of sets[key]){
   const links=relations(x),id=notionId(x.url),f=links.length===1?map.get(links[0]):null;
   if(!f||!f[key+'Links'].includes(id)){stats.unmatched++;continue}
   const year=key==='capacity'?num(x.Yıl):2025;
   const slot=f.id+':'+year;
   if(!Number.isInteger(year)||seen.has(slot)){stats.conflict++;continue}seen.add(slot);
   if(key==='market')f.market={id,productionYear:2025,reportDate:date(x['date:Rapor tarihi:start']),production:num(x['Üretim 2025 bilinen toplam t']),consumption:num(x['Katkı bilinen toplam t']),supplierDoses:clean(x['Tedarikçiler ve dozlar']),cementTypes:clean(x['Çimento tipleri']),missingProduction:num(x['Eksik üretim satırı']),missingConsumption:num(x['Eksik tüketim satırı'])};
   else f.capacity.push({id,year,periodEndMonth:num(x['Dönem son ay']),annualCapacity:num(x['Esas çimento kapasitesi t/yıl']),production:num(x['Kullanılan kapasite üretim t']),utilization:num(x['Uygulanan KKO yüzde']),capacityMethod:clean(x['Kapasite yöntemi']),productionMethod:clean(x['Üretim yöntemi'])});
   stats.matched++;
  }
  // Fail closed if a view is filtered, a reverse relation is absent, or a year is duplicated.
  const expected=[...map.values()].flatMap(f=>f[key+'Links']);
  assert(new Set(expected).size===expected.length&&expected.length===sets[key].length&&stats.matched===sets[key].length,'incomplete_or_conflicting_'+key);
 }
 for(const f of map.values()){f.capacity.sort((a,b)=>a.year-b.year);delete f.marketLinks;delete f.capacityLinks;}
 const activity={};for(const [k,c] of Object.entries(config))activity[k]=sets[k].map(x=>{const d=date(x[c.date]),ids=relations(x),p=ids.length===1?map.get(ids[0]):null;return {name:clean(x[c.title])||p?.name||'Kaynak kaydı',extra:[d,clean(x.Durum),ids.length!==1?'Tesis ilişkisi incelemede':null].filter(Boolean).join(' · '),url:'https://app.notion.com/p/'+notionId(x.url),date:d,status:clean(x.Durum)}});
 const counts=Object.fromEntries(Object.entries(activity).map(([k,a])=>[k,a.length])),monthly=Array(7).fill(0);let completed=0,periodVisits=0,mayCredit=0;for(const x of activity.visits){if(x.status!=='Tamamlandı'||!x.date||x.date>asOf)continue;completed++;if(x.date>='2026-05-01'&&x.date<='2026-12-31'){periodVisits++;const month=+x.date.slice(5,7);if(month===5)mayCredit++;else monthly[month-6]++;}}
 const metrics={ok:true,source:'notion_exact_relations',counts,completed,periodVisits,monthly,mayCredit,periodDefinition:'2026-06-01 to 2026-12-31, May 2026 included; completed, valid date, not future; source rows not official KPI',audit:{duplicateCount:0,sourceRecords:counts,uniqueRecords:counts}};
 return {byId:map,audit,asOf,activity,metrics};
}
function selftest(){
 const id='a'.repeat(32),other='b'.repeat(32),url='https://app.notion.com/p/'+id;
 const mk=(n,fields)=>({url:'https://app.notion.com/p/'+n.repeat(32),...fields});
 const sets={plants:[{url,Firma:'Synthetic', 'Mevcut katkı tedarikçisi':'', 'DA dozaj g/t':0},{url:'https://app.notion.com/p/'+other,Firma:'Other'}],visits:[mk('c',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-18',Durum:'Tamamlandı',Ziyaret:'Done'}),mk('d',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-28',Durum:'Planlandı',Ziyaret:'Planned'})],samples:[mk('e',{Fabrika:JSON.stringify([url,'https://app.notion.com/p/'+other]),'date:Gönderim tarihi:start':'2026-11-18',Durum:'Gönderildi'})],trials:[mk('f',{Fabrika:JSON.stringify([url]),'date:Tarih:start':'2026-11-18',Durum:'Analiz bekliyor','Dozaj g/t':null,'Deneme dozajları g/t':'750; 500'})]};
 sets.market=[mk('1',{Fabrika:JSON.stringify([url]),'Üretim 2025 bilinen toplam t':0,'Tedarikçiler ve dozlar':'Synthetic 500 g/t'})];sets.capacity=[mk('2',{Fabrika:JSON.stringify([url]),Yıl:2025,'Esas çimento kapasitesi t/yıl':1000})];sets.plants[0]['Pazar tahmini']=JSON.stringify([sets.market[0].url]);sets.plants[0]['Kullanılan kapasite kayıtları']=JSON.stringify([sets.capacity[0].url]);const r=build(sets,{asOf:'2026-11-28'});assert.equal(r.byId.get(id).market.production,0);assert.equal(r.byId.get(id).capacity[0].production,null);assert.throws(()=>build({...sets,capacity:[]}));assert.equal(r.byId.get(id).latest.visits.title,'Done');assert.equal(r.byId.get(id).latest.samples,null);assert.equal(r.audit.samples.ambiguous,1);assert.equal(r.activity.samples.length,1);assert.equal(r.metrics.counts.visits,2);assert.equal(r.metrics.completed,1);assert.equal(r.metrics.periodVisits,1);assert.equal(r.metrics.monthly[5],1);assert.equal(r.metrics.mayCredit,0);assert.equal(r.byId.get(id).latest.trials.dose,null);assert.equal(r.byId.get(id).latest.trials.doseAlternatives,'750; 500');assert.equal(r.byId.get(id).supplier,null);assert.equal(r.byId.get(id).strengthDose,0);assert.equal(notionId('https://evil.example/'+id),null);assert.equal(date('2026-02-30'),null);assert.throws(()=>build({...sets,plants:[sets.plants[0],sets.plants[0]]}));console.log('SCC_FACTORY_CONTEXT_SELFTEST_OK');
}
module.exports={ids,views,build,notionId,date};
if(require.main===module)selftest();
