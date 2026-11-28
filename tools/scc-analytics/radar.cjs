'use strict';
const {notionId,date,build}=require('../scc-gateway/factory-context.cjs');
const {commercialScenario}=require('./analytics.cjs');
const scopes={verified:'Doğrulanmış tesis'};
const stageDefs={
 visits:{date:'date:Tarih:start',ok:x=>x.Durum==='Tamamlandı'},
 samples:{date:'date:Gönderim tarihi:start',ok:x=>['Gönderildi','Teslim edildi','Laboratuvar testi','Olumlu','Olumsuz','Beklemede'].includes(x.Durum)},
 trials:{date:'date:Tarih:start',ok:x=>x.Durum!=='Planlandı'&&(x['Kaynak aksiyon']==='End. Deneme'||['Sürüyor','Analiz bekliyor','Başarılı','Tekrar gerekli','Başarısız'].includes(x.Durum))},
 offers:{date:'date:Teklif tarihi:start',ok:x=>x['Kayıt türü']==='Teklif'},
 sales:{date:'date:Teklif tarihi:start',ok:x=>x['Kayıt türü']==='Satış'&&x.Aşama==='Kazanıldı'}
};
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
const clean=x=>typeof x==='string'&&x.trim()&&!/^(formulaResult|rollupResult):/.test(x)?x.trim().slice(0,200):null;
function exact(row,byId){let a=row.Fabrika;try{if(typeof a==='string')a=JSON.parse(a)}catch{return null}if(!Array.isArray(a)||a.length!==1)return null;const id=notionId(a[0]);return byId.has(id)?id:null}
function paired(x,a,b){const p=num(x[a]),q=num(x[b]);return p!==null&&q!==null?{base:p,trial:q,delta:q-p}:null}
function radar(sets,{asOf=new Date().toISOString().slice(0,10)}={}){
 const f=build(sets,{asOf});if(!Array.isArray(sets.sales))throw Error('sales_incomplete');
 const salesIds=new Set();for(const r of sets.sales){const id=notionId(r.url);if(!id||salesIds.has(id))throw Error('sales_duplicate');salesIds.add(id)}
 const per=new Map([...f.byId.keys()].map(id=>[id,{visits:[],samples:[],trials:[],offers:[],sales:[]}]));
 const stages=[];for(const [key,def] of Object.entries(stageDefs)){
  const rows=sets[key==='offers'?'sales':key],eligible=rows.filter(def.ok);let matched=0,undated=0,excluded=0;
  for(const x of eligible){const id=exact(x,f.byId);if(!id){excluded++;continue}matched++;const d=date(x[def.date]);if(!d){undated++;continue}if(d>asOf)continue;per.get(id)[key].push({row:x,date:d,id:notionId(x.url)})}
  const n=[...per.values()].filter(x=>x[key].length>0).length;stages.push({key,records:eligible.length,matched,excluded,undated,facilities:n});
 }
 function shift(d,n){const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)}
 const weekday=(new Date(asOf+'T00:00:00Z').getUTCDay()+6)%7,monday=shift(asOf,-weekday);
 function period(start,end,partial){return {start,end,partial,stages:Object.keys(stageDefs).map(key=>{let records=0,facilities=0;for(const x of per.values()){const n=x[key].filter(a=>a.date>=start&&a.date<=end).length;records+=n;if(n)facilities++}return {key,records,facilities}})}}
 const weekly=[period(shift(monday,-7),shift(monday,-1),false),period(monday,asOf,true)];
 const latest=a=>a.slice().sort((x,y)=>y.date.localeCompare(x.date)||y.id.localeCompare(x.id))[0]??null;
 const overlap=(a,b)=>[...per.values()].filter(x=>x[a].length&&x[b].length).length;
 const chronology=(a,b)=>[...per.values()].filter(x=>x[a].some(v=>x[b].some(w=>v.date<=w.date))).length;
 const rows=[];
 for(const [id,plant] of f.byId){const acts=per.get(id),v=latest(acts.visits),s=latest(acts.samples),t=latest(acts.trials),o=latest(acts.offers),sold=latest(acts.sales);
  const quality=[],actions=[],reasons=[];let score=0;
  const valid=plant.scope===scopes.verified;
  const c=plant.capacity.find(x=>x.year===2025&&x.periodEndMonth===12),p=num(c?.production);
  const technical=t?{strength28:paired(t.row,'Baz 28g MPa','Deneme 28g MPa'),energy:paired(t.row,'Baz enerji kWh/t','Deneme enerji kWh/t'),throughput:paired(t.row,'Baz kapasite t/saat','Deneme kapasite t/saat'),dose:num(t.row['Dozaj g/t']),cement:clean(t.row['Çimento tipi']),mill:clean(t.row['Değirmen / Hat']),clinker:num(t.row['Klinker oranı %']),mineralogy:null,doseBasis:null,status:clean(t.row.Durum),source:'https://app.notion.com/p/'+t.id}:null;
  const add=(n,reason)=>{score+=n;reasons.push({points:n,reason})};
  if(t&&['Analiz bekliyor','Sürüyor','Tekrar gerekli'].includes(t.row.Durum)){add(45,'Deneme sonucu veya tekrar takibi');actions.push('Deneme sonuçlarını ve sonraki adımı doğrula')}
  else if(t){add(30,'Deneme kaydı');actions.push('Deneme durumunu doğrula')}
  else if(s&&s.row.Durum!=='Olumsuz'){add(30,'Numune var, ilişkili tesis denemesi yok');actions.push('Numune sonucunu takip et; deneme uygunluğunu değerlendir')}
  else if(v){add(15,'Tamamlanan ziyaret');actions.push('Bir sonraki müşteri temasını planla')}
  else{actions.push('Faaliyet geçmişini doğrula')}
  if(o&&['Teklif','Müzakere','Görüşme','Yeni'].includes(o.row.Aşama)){add(25,'Açık teklif');actions.unshift('Teklif takibini değerlendir')}
  if(sold)actions.unshift('Kayıtlı satış sonrası takibi değerlendir');
  if(technical&&(!technical.strength28||!technical.energy)){add(10,'Eksik karşılaştırmalı teknik sonuç');quality.push('Baz/deneme dayanım veya enerji çifti eksik')}
  if(!plant.supplier){quality.push('Tedarikçi bilgisi eksik');actions.push('Mevcut tedarikçiyi doğrula')}
  if(p===null)quality.push('2025 üretim bilgisi eksik');
  if(!valid)quality.push('Tesis kimliği inceleme gerektiriyor');
  // Unknown values are not scored as zero potential. No predictive probabilities or monetary claims.
  rows.push({id,name:plant.name??'İsimsiz tesis',city:plant.city,scope:plant.scope,score:valid?score:null,reasons,actions,quality,latest:{visit:v?.date??null,sample:s?.date??null,trial:t?.date??null,offer:o?.date??null,sale:sold?.date??null},technical,production2025:p,productionMethod:c?.productionMethod??null,source:'https://app.notion.com/p/'+id});
 }
 rows.sort((a,b)=>(b.score??-1)-(a.score??-1)||a.id.localeCompare(b.id));
 return {schemaVersion:1,mode:'live_notion_radar',asOf,source:'notion_exact_facility_relations',weekly,stages,sourceCounts:{plants:sets.plants.length,visits:sets.visits.length,samples:sets.samples.length,trials:sets.trials.length,sales:sets.sales.length},overlaps:[['visits','samples'],['samples','trials'],['trials','offers'],['offers','sales']].map(([from,to])=>({from,to,overlap:overlap(from,to),chronological:chronology(from,to)})),conversion:null,conversionReason:'Fırsat/ürün bazında ortak dönüşüm kimliği doğrulanmadı; tesis örtüşmesi dönüşüm oranı değildir.',scoring:{version:1,meaning:'Takip önceliği, satış olasılığı değil; yalnız doğrulanmış tesisler puanlanır.'},rows,modelCalls:0,writes:0};
}
module.exports={radar};
