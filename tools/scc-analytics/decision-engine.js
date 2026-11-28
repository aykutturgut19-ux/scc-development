'use strict';
const stages=['visits','samples','trials','offers','sales'];
const present=x=>typeof x==='string'&&x.trim().length>0;
const finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
function production(row){if(!finite(row.production2025))return {kind:'unknown',value:null};return {kind:row.productionMethod==='Şirket üretim açıklaması'?'company_reported':present(row.productionMethod)?'method_not_company_disclosed':'unknown_method',value:row.production2025,method:row.productionMethod??null};}
// Suggested follow-up cadence, not a contractual due date or a recorded customer promise.
function actionPlan(rows,asOf){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf+'T00:00:00Z')))throw Error('date_invalid');
 const now=Date.parse(asOf+'T00:00:00Z'),day=86400000;
 const rules=[['trial',7,'Deneme sonucu ve sonraki adım'],['offer',7,'Teklif takibi'],['sample',14,'Numune sonucu takibi'],['visit',30,'Müşteri görüşmesi']];
 const out=[];
 for(const x of rows){if(x.score===null)continue;
  for(const [stage,cadence,label] of rules){const date=x.latest?.[stage];if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))continue;
   const t=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(t)||t>now)continue;
   // A later downstream record makes the earlier stage less informative, not an actual closed task.
   if(stage==='sample'&&x.latest?.trial>=date||stage==='visit'&&[x.latest?.sample,x.latest?.trial,x.latest?.offer,x.latest?.sale].some(v=>v&&v>=date)||stage==='offer'&&x.latest?.sale>=date)continue;
   const age=Math.floor((now-t)/day);out.push({id:x.id,name:x.name,stage,label,age,cadence,review:age>=cadence,source:x.source,score:x.score});break;
  }
 }
 return out.sort((a,b)=>Number(b.review)-Number(a.review)||(b.age-b.cadence)-(a.age-a.cadence)||b.score-a.score||a.id.localeCompare(b.id));
}
function report(radar){
 if(radar?.mode!=='live_notion_radar'||radar.modelCalls!==0||radar.writes!==0||!Array.isArray(radar.rows)||!Array.isArray(radar.weekly)||radar.weekly.length!==2)throw Error('incomplete_inputs');
 const seen=new Set();const rows=radar.rows.map(x=>{if(typeof x.id!=='string'||!/^[a-f0-9]{32}$/.test(x.id)||seen.has(x.id))throw Error('invalid_identity');seen.add(x.id);
 const p=production(x),actions=[];
 if(x.score===null)actions.push('Tesis kimliğini doğrula');else if(x.technical)actions.push('Deneme sonucu ve sonraki müşteri aksiyonunu takip et');else if(x.latest?.sample)actions.push('Numune sonucunu takip et; deneme ön koşullarını doğrula');else if(x.latest?.visit)actions.push('Takip görüşmesini planla');else actions.push('Faaliyet geçmişini doğrula');
 if(p.kind==='unknown')actions.push('Üretim kaynağını tamamla');else if(p.kind!=='company_reported')actions.push('Üretim tahminini / yöntemini doğrula');
 return {id:x.id,name:x.name,city:x.city,score:x.score,source:x.source,production:p,actions,latest:x.latest};
 });
 for(const w of radar.weekly){if(!Array.isArray(w.stages)||w.stages.length!==5||w.stages.some((s,i)=>s.key!==stages[i]||!Number.isSafeInteger(s.records)||s.records<0||!Number.isSafeInteger(s.facilities)||s.facilities<0||s.facilities>s.records))throw Error('week_invalid')}
 return {asOf:radar.asOf,weekly:radar.weekly,rows,actionPlan:actionPlan(rows,radar.asOf),coverage:{facilities:rows.length,verified:rows.filter(x=>x.score!==null).length,trialFollowups:rows.filter(x=>x.latest?.trial).length},conversion:null,modelCalls:0,writes:0};
}
if(typeof module==='object')module.exports={report,actionPlan};
